import type { Texture, WebGLProgramParametersWithUniforms } from 'three';
import { animateShader, repeatingCopy, texturedMaterials } from './shader-patch';
import { resolvePreloadedTexture } from './texture';
import { lerp } from '../gfx/util/math';
import type { GfxElement } from '../gfx/types';
import type { GfxElementRuntime, SpawnOpts } from './types';

type ShaderParam = NonNullable<GfxElement['hlsl_shader']>['params'][number];
type ParamChannel = ShaderParam['channels'][number];

interface HlslShader {
  /** Textures besides `sBase`, the element's own one. */
  samplers: readonly string[];
  /** Numbers the shader reads and their values when a file doesn't set them. */
  params: Readonly<Record<string, number>>;
  /** Body of a GLSL function that returns the color before the element's own
   *  color multiplies it. `uv` is the animated UV and `originUv` the one the
   *  geometry has. */
  body: string;
}

/**
 * HLSL shaders of `shaders.pck` (`shaders\2.2\hlsl\gfx2`) by lowercase file
 * name. They also write a picture for the bloom of the game's screen, which
 * isn't drawn here.
 */
const SHADERS: Readonly<Record<string, HlslShader>> = {
  // Two scrolling textures shift the places the element's texture and the mask
  // are read at.
  '粒子扰动复杂.hlslp': {
    samplers: ['sDisturb1', 'sDisturb2', 'sMask'],
    params: {
      g_Disturb1Power: 0.5, g_Disturb2Power: 0.5,
      g_DisturbMaskPower1: 0.5, g_DisturbMaskPower2: 0.5,
      g_DisturbUSpeed: 0, g_DisturbVSpeed: 0, g_DisturbUSpeed2: 0, g_DisturbVSpeed2: 0,
      g_AlphaMPower: 1, g_AlphaPower: 0, g_DiffuseUVClamp: 1, g_fBloomPower: 1,
    },
    body: `
  vec2 disturb1 = texture2D(sDisturb1, originUv
    + uTime * vec2(g_DisturbUSpeed, g_DisturbVSpeed)).xy * 2.0 - 1.0;
  vec2 disturb2 = texture2D(sDisturb2, originUv
    + uTime * vec2(g_DisturbUSpeed2, g_DisturbVSpeed2)).xy * 2.0 - 1.0;
  vec2 baseUv = uv + disturb1 * g_Disturb1Power + disturb2 * g_Disturb2Power;
  vec4 color = texture2D(sBase, g_DiffuseUVClamp > 0.5 ? baseUv : clamp(baseUv, 0.0, 1.0));
  color.a *= texture2D(sMask, originUv
    + disturb1 * g_DisturbMaskPower1 + disturb2 * g_DisturbMaskPower2).g;
  // Dark places disappear first; files animate the level up to 1.
  float light = dot(color.rgb, vec3(0.3, 0.59, 0.11));
  color.a *= max(light - g_AlphaPower, 0.0) / max(1.0 - g_AlphaPower, 1e-4) * g_AlphaMPower;
  return vec4(color.rgb * g_fBloomPower, color.a);`,
  },
};

type ShadedElement = Pick<GfxElement, 'hlsl_shader' | 'warp' | 'body'>;

function findShader(element: ShadedElement): HlslShader | undefined {
  // As with pixel shaders, see `shaderBody` there.
  if (element.warp || element.body.kind === 'container') return undefined;
  const file = element.hlsl_shader?.path.split(/[\\/]/).pop() ?? '';
  return SHADERS[file.toLowerCase()];
}

/** Shaders name their textures by full paths, elements inside `gfx\textures`. */
function textureFile(element: ShadedElement, sampler: string): string {
  const path = element.hlsl_shader!.textures.find((t) => t.sampler === sampler)?.path ?? '';
  return path.replace(/^gfx[\\/]textures[\\/]/i, '');
}

export function hasHlslShader(element: ShadedElement): boolean {
  return findShader(element) !== undefined;
}

/** `element` with the texture its shader draws: files may leave the one of the
 *  element empty or out of date. */
export function withShaderTexture<T extends GfxElement>(element: T): T {
  const file = findShader(element) && textureFile(element, 'sBase');
  return file ? { ...element, tex_file: file } : element;
}

/** The other textures the shader of `element` reads. */
export function hlslTextureFiles(element: ShadedElement): string[] {
  return findShader(element)?.samplers.map((s) => textureFile(element, s)).filter(Boolean) ?? [];
}

/** Value of an animated number `ms` after its element began. */
export function sampleParam({ default_value, keys }: ParamChannel, ms: number): number {
  if (keys.length === 0) return default_value;
  const next = keys.findIndex((k) => k.time > ms);
  if (next === 0) return keys[0].value;
  if (next < 0) return keys[keys.length - 1].value;
  const from = keys[next - 1], to = keys[next];
  return lerp(from.value, to.value, (ms - from.time) / (to.time - from.time));
}

/** Makes a material read its texture through the shader. */
function patchShader(
  shader: WebGLProgramParametersWithUniforms, declarations: string, body: string,
): void {
  shader.vertexShader = shader.vertexShader
    .replace('void main() {', 'varying vec2 vOriginUv;\nvoid main() {\n  vOriginUv = uv;');
  shader.fragmentShader = shader.fragmentShader
    .replace('void main() {', `varying vec2 vOriginUv;
${declarations}
vec4 readTexture(vec2 uv, vec2 originUv) {${body}
}
void main() {`)
    // Our own particle shader and the built-in ones.
    .replace('texture2D(uTex, vUv)', 'readTexture(vUv, vOriginUv)')
    .replace('#include <map_fragment>', 'diffuseColor *= readTexture(vMapUv, vOriginUv);');
}

/**
 * Draws the meshes of `runtime` with the element's HLSL shader. Without the
 * shader or one of its textures the element stays as it is.
 */
export function withHlslShader(runtime: GfxElementRuntime, opts: SpawnOpts): GfxElementRuntime {
  const { element } = opts;
  const { samplers, params, body } = findShader(element)!;
  const materials = texturedMaterials(runtime);
  if (materials.length === 0) return runtime;

  const sources: [string, Texture][] = [];
  for (const sampler of ['sBase', ...samplers]) {
    const file = sampler === 'sBase' ? element.tex_file : textureFile(element, sampler);
    const source = resolvePreloadedTexture(file, opts.pkg, opts.preloadedTextures, 'shader');
    if (!source) return runtime;
    sources.push([sampler, source as Texture]);
  }

  const uniforms: Record<string, { value: unknown }> = {};
  const textures = sources.map(([sampler, source]) => {
    const texture = repeatingCopy(source, opts.three);
    uniforms[sampler] = { value: texture };
    return texture;
  });
  const channels = new Map<string, ParamChannel | undefined>();
  for (const [name, value] of Object.entries(params)) {
    uniforms[name] = { value };
    channels.set(name, element.hlsl_shader!.params.find((p) => p.name === name)?.channels[0]);
  }
  uniforms.uTime = { value: 0 };

  const declarations = [
    ...sources.map(([s]) => `uniform sampler2D ${s};`),
    ...['uTime', ...Object.keys(params)].map((p) => `uniform float ${p};`),
  ].join('\n');
  for (const material of materials) {
    const patch = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      patch.call(material, shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      patchShader(shader, declarations, body);
    };
    material.customProgramCacheKey = () => `hlsl shader ${element.hlsl_shader!.path} ${key}`;
  }

  return animateShader(runtime, opts, textures, (ms) => {
    uniforms.uTime.value = ms / 1000;
    for (const [name, channel] of channels) {
      if (channel) uniforms[name].value = sampleParam(channel, ms);
    }
  });
}
