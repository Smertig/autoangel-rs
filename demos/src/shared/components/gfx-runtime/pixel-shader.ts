import type { Material, Mesh, MeshBasicMaterial, ShaderMaterial, Texture } from 'three';
import { createKeypointAnimator } from './keypoint-animator';
import { appendToFragment, createRawTexture } from './shader-patch';
import { resolvePreloadedTexture } from './texture';
import type { GfxElement } from '../gfx/types';
import type { GfxElementRuntime, SpawnOpts } from './types';

type ShaderConst = NonNullable<GfxElement['pixel_shader']>['consts'][number];
type Vec4 = [number, number, number, number];

/** Eats the picture away where the mask is below `uConst[0].r`; `edge` styles
 *  what is `left` next to the hole. */
const dissolve = (edge = '') => `
  float left = texture2D(uShaderTex, uv).r - uConst[0].r;
  if (left <= 0.0) return vec4(color.rgb, 0.0);${edge}
  return color;`;

/**
 * Pixel shaders of `shaders.pck` by file name, as bodies of a GLSL function.
 * `color` is what the element looks like without them, `uOwnTex` its own
 * texture and `uShaderTex` the extra one, both as stored in the files.
 */
const SHADERS: Readonly<Record<string, string>> = {
  // ps\dissolve.txt
  '溶解.sdr': dissolve(),
  // ps\dissolve_edgealpha.txt: the edge, `uConst[1].r` wide, is translucent.
  '溶解边缘半透.sdr': dissolve(`
  if (left <= uConst[1].r) color.a = min(left * 8.0, 1.0);`),
  // ps\dissolve_edgecolor.txt: the edge is also painted with `uConst[2]`.
  '溶解边缘颜色.sdr': dissolve(`
  if (left <= uConst[1].r) {
    color.a = left * 8.0;
    color = vec4(min(uConst[2].rgb * (1.0 + color.a), 1.0), min(color.a, 1.0));
  }`),
  // ps\fluid.txt: the element's texture tells where to read the other one, and
  // `uConst[0]` moves that place. The element's color and opacity are ignored.
  '流动.sdr': `
  vec4 own = texture2D(uOwnTex, uv);
  return mix(own, texture2D(uShaderTex, own.rg + uConst[0].rg), uConst[1].r);`,
};

/** Registers the shaders above read. */
const CONST_COUNT = 3;

const DECLARATIONS = /* glsl */ `
uniform sampler2D uOwnTex;
uniform sampler2D uShaderTex;
uniform vec4 uConst[${CONST_COUNT}];
`;

type ShadedElement = Pick<GfxElement, 'pixel_shader' | 'warp' | 'body'>;

function shaderBody(element: ShadedElement): string | undefined {
  // Space warp is drawn by a shader of its own, and a container draws nothing
  // itself: its shader doesn't reach the elements inside.
  if (element.warp || element.body.kind === 'container') return undefined;
  return SHADERS[element.pixel_shader?.path ?? ''];
}

/** The extra texture `element` is drawn with, if any. */
export function shaderTextureFile(element: ShadedElement): string | undefined {
  return shaderBody(element) === undefined ? undefined : element.pixel_shader!.texture || undefined;
}

/** Value of an animated constant `ms` after its element began (engine
 *  `g_GfxApplyPixelShaderConsts`). */
export function sampleShaderConst(
  { init_value, loop_count, targets }: ShaderConst, ms: number,
): Vec4 {
  if (targets.length === 0) return init_value;
  const last = targets[targets.length - 1].value;
  const endless = targets.some((t) => t.interval === 0);
  if (!endless) {
    const total = targets.reduce((sum, t) => sum + Math.abs(t.interval), 0);
    if (loop_count >= 0 && ms >= total * loop_count) return last;
    ms %= total;
  }

  let from = init_value;
  let end = 0;
  for (const { interval, value } of targets) {
    const start = from;
    if (interval === 0) return value.map((v, i) => start[i] + v * ms / 1000) as Vec4;
    end += Math.abs(interval);
    if (ms <= end) {
      if (interval < 0) return start;
      const left = (end - ms) / interval;
      return value.map((v, i) => start[i] * left + v * (1 - left)) as Vec4;
    }
    from = value;
  }
  return last;
}

/**
 * Draws the meshes of `runtime` with the element's custom pixel shader
 * (engine `A3DGFXElement::ApplyPixelShader`). Without the shader or its
 * texture the element stays as it is.
 */
export function withPixelShader(runtime: GfxElementRuntime, opts: SpawnOpts): GfxElementRuntime {
  const { element } = opts;
  const materials = new Set<Material>();
  runtime.root.traverse((o: Mesh) => {
    const material = o.material as MeshBasicMaterial | undefined;
    // Meshes of models may have no texture, and then no UV to draw with.
    if (material && ('isShaderMaterial' in material || material.map)) materials.add(material);
  });
  const file = shaderTextureFile(element);
  const source = file && materials.size > 0
    ? resolvePreloadedTexture(file, opts.pkg, opts.preloadedTextures, 'pixel shader') : null;
  if (!source) return runtime;

  const mask = createRawTexture(source as Texture);
  mask.wrapS = mask.wrapT = opts.three.RepeatWrapping;
  const consts = element.pixel_shader!.consts.filter((c) => c.index >= 0 && c.index < CONST_COUNT);
  const uConst = { value: Array.from({ length: CONST_COUNT }, () => new opts.three.Vector4()) };
  const update = (ms: number) => {
    for (const c of consts) uConst.value[c.index].fromArray(sampleShaderConst(c, ms));
  };
  update(0);

  const body = shaderBody(element)!;
  const textures = [mask];
  for (const material of materials) {
    const patch = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    // Our own particle shader and the built-in ones name their UV differently.
    const [map, uv]: [Texture, string] = 'isShaderMaterial' in material
      ? [(material as ShaderMaterial).uniforms.uTex.value, 'vUv']
      : [(material as MeshBasicMaterial).map!, 'vMapUv'];
    // Never uploaded for the shaders that don't read it.
    const ownTex = createRawTexture(map);
    textures.push(ownTex);
    material.onBeforeCompile = (shader, renderer) => {
      patch.call(material, shader, renderer);
      shader.uniforms.uOwnTex = { value: ownTex };
      shader.uniforms.uShaderTex = { value: mask };
      shader.uniforms.uConst = uConst;
      appendToFragment(
        shader,
        `${DECLARATIONS}vec4 applyPixelShader(vec4 color, vec2 uv) {${body}\n}\n`,
        `gl_FragColor = applyPixelShader(gl_FragColor, ${uv});`,
      );
    };
    material.customProgramCacheKey = () => `pixel shader ${element.pixel_shader!.path} ${key}`;
  }

  // The constants start over with every repeat of the keypoints (`ResumeLoop`).
  const clock = createKeypointAnimator(element);
  const clockTarget = new opts.three.Object3D();
  let elapsedMs = 0;
  return {
    ...runtime,
    tick(dt) {
      runtime.tick(dt);
      // The engine doesn't advance them for trails cloned onto particles.
      if (opts.particle) return;
      elapsedMs += dt * opts.gfxSpeed * 1000;
      clock?.tickTo(elapsedMs, clockTarget);
      update(clock?.passMs() ?? elapsedMs);
    },
    dispose() {
      runtime.dispose();
      for (const texture of textures) texture.dispose();
    },
  };
}
