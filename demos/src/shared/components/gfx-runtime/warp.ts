import type * as ThreeModule from 'three';
import type { FramebufferTexture, Material, Mesh, Texture, WebGLRenderer } from 'three';
import type { GfxElement } from '../gfx/types';

/** Kinds whose `warp` elements are drawn. */
const WARP_KINDS: ReadonlySet<string> = new Set(['particle', 'grid_decal_3d', 'trail']);

/** A space-warp element the preview can't draw. */
export function isUnsupportedWarp(element: Pick<GfxElement, 'warp' | 'body'>): boolean {
  return !!element.warp && !WARP_KINDS.has(element.body.kind);
}

/** Warp textures are vectors, not colors: keep them from being decoded as sRGB. */
export function createWarpSource(source: Texture): Texture {
  const raw = source.clone();
  raw.colorSpace = '';
  raw.needsUpdate = true;
  return raw;
}

/** The canvas as it was before the first warp element of a frame. */
interface SceneCopy {
  texture: FramebufferTexture;
  frame: number;
  /** Materials showing the copy; it is freed along with the last of them. */
  users: Set<Material>;
}
const sceneCopies = new WeakMap<WebGLRenderer, SceneCopy>();

function copyScene(renderer: WebGLRenderer, user: Material, THREE: typeof ThreeModule): FramebufferTexture {
  const { width, height } = renderer.domElement;
  let copy = sceneCopies.get(renderer);
  if (!copy || copy.texture.image.width !== width || copy.texture.image.height !== height) {
    copy?.texture.dispose();
    const texture = new THREE.FramebufferTexture(width, height);
    texture.minFilter = texture.magFilter = THREE.LinearFilter;
    copy = { texture, frame: -1, users: copy?.users ?? new Set() };
    sceneCopies.set(renderer, copy);
  }
  if (!copy.users.has(user)) {
    const { users } = copy;
    users.add(user);
    user.addEventListener('dispose', function release() {
      user.removeEventListener('dispose', release);
      users.delete(user);
      if (users.size > 0) return;
      sceneCopies.get(renderer)?.texture.dispose();
      sceneCopies.delete(renderer);
    });
  }
  if (copy.frame !== renderer.info.render.frame) {
    copy.frame = renderer.info.render.frame;
    renderer.copyFramebufferToTexture(copy.texture);
  }
  return copy.texture;
}

/** Engine `spacewarp.txt`: redraws the scene shifted by the texture's red and
 *  green, as far as `strength` (a share of the screen) and its alpha allow. */
const WARP_PARS = /* glsl */ `
uniform sampler2D uScene;
vec4 warpScene(vec4 texel, vec2 strength) {
  if (texel.a < 0.05) discard;
  vec2 shift = (1.0 - 2.0 * texel.rg) * strength * texel.a;
  return texture2D(uScene, gl_FragCoord.xy / vec2(textureSize(uScene, 0)) + shift);
}
`;

/**
 * Turns `mesh` into a space-warp surface (engine `CECFullGlowRender::DoWarps`):
 * instead of its own color it shows the scene behind it, displaced.
 * `strength` is a GLSL expression over the varyings of `material`; `texel` one
 * for its texture sample.
 */
export function makeWarpSurface(
  mesh: Mesh, material: Material, texel: string, strength: string,
  THREE: typeof ThreeModule,
): void {
  const uScene = { value: null as Texture | null };
  material.blending = THREE.NoBlending;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uScene = uScene;
    const end = shader.fragmentShader.lastIndexOf('}');
    shader.fragmentShader = WARP_PARS + shader.fragmentShader.slice(0, end)
      + `  gl_FragColor = warpScene(${texel}, ${strength});\n}\n`;
  };
  material.customProgramCacheKey = () => `warp ${texel} ${strength}`;
  mesh.renderOrder = 1000; // after everything it may distort
  mesh.onBeforeRender = (renderer) => { uScene.value = copyScene(renderer, material, THREE); };
}
