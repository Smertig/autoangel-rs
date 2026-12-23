import type { Material, WebGLProgramParametersWithUniforms } from 'three';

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
