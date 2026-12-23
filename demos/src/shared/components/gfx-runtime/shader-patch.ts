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

/**
 * Engine `m_fZOffset`: depth-test a plane parallel to the screen as if it
 * were this much closer to the camera, without moving or resizing it on screen.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function offsetDepth(material: any, uZOffset: { value: number }): void {
  const patch = material.onBeforeCompile;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  material.onBeforeCompile = (shader: any, renderer: any) => {
    patch.call(material, shader, renderer);
    shader.uniforms.uZOffset = uZOffset;
    shader.vertexShader = `uniform float uZOffset;\n${shader.vertexShader}`.replace(
      '#include <logdepthbuf_vertex>',
      /* glsl */ `
      // The engine doesn't draw a plane that is out of the depth range by itself.
      if (abs(gl_Position.z) < gl_Position.w) {
        // Past the near plane the engine clamps the depth, so stay in front.
        float shiftedZ = min(mvPosition.z + uZOffset * length(modelMatrix[2].xyz), -1e-4);
        vec4 shifted = projectionMatrix * vec4(0.0, 0.0, shiftedZ, 1.0);
        gl_Position.z = clamp(shifted.z / shifted.w, -1.0, 1.0) * gl_Position.w;
      }
      #include <logdepthbuf_vertex>`,
    );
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
