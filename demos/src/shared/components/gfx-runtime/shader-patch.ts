import type {
  Material, Mesh, MeshBasicMaterial, Texture, WebGLProgramParametersWithUniforms,
} from 'three';
import { createKeypointAnimator } from './keypoint-animator';
import type { GfxElementRuntime, SpawnOpts } from './types';

/** Adds `declarations` to the fragment shader and `statement` as its last one. */
export function appendToFragment(
  shader: WebGLProgramParametersWithUniforms, declarations: string, statement: string,
): void {
  const end = shader.fragmentShader.lastIndexOf('}');
  shader.fragmentShader = `${declarations}${shader.fragmentShader.slice(0, end)}  ${statement}\n}\n`;
}

/**
 * Makes a built-in material write its colors as they are. The engine blends
 * GFX without gamma correction, so their textures and colors are never decoded
 * to linear (see `loadParticleTexture`) and must not be encoded back. Call it
 * before other patches of the shader.
 */
export function writeStoredColors(material: Material): void {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <colorspace_fragment>', '');
  };
}

/** Materials of `runtime` that draw a texture. Meshes of models may have none,
 *  and then no UV to draw with. */
export function texturedMaterials(runtime: GfxElementRuntime): Material[] {
  const materials = new Set<Material>();
  runtime.root.traverse((o: Mesh) => {
    const material = o.material as MeshBasicMaterial | undefined;
    if (material && ('isShaderMaterial' in material || material.map)) materials.add(material);
  });
  return [...materials];
}

/** Copy of a shared texture that repeats outside its bounds. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function repeatingCopy(source: Texture, three: any): Texture {
  const copy = source.clone();
  copy.needsUpdate = true;
  copy.wrapS = copy.wrapT = three.RepeatWrapping;
  return copy;
}

/** Runs `update` with the time since the element began, starting over with
 *  every repeat of its keypoints (engine `ResumeLoop`), and frees `textures`
 *  together with `runtime`. */
export function animateShader(
  runtime: GfxElementRuntime, opts: SpawnOpts, textures: Texture[], update: (ms: number) => void,
): GfxElementRuntime {
  const clock = createKeypointAnimator(opts.element);
  const clockTarget = new opts.three.Object3D();
  let elapsedMs = 0;
  update(0);
  return {
    ...runtime,
    tick(dt) {
      runtime.tick(dt);
      // The engine doesn't advance shaders of trails cloned onto particles.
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
