import type { Texture, WebGLProgramParametersWithUniforms } from 'three';

/** Adds `declarations` to the fragment shader and `statement` as its last one. */
export function appendToFragment(
  shader: WebGLProgramParametersWithUniforms, declarations: string, statement: string,
): void {
  const end = shader.fragmentShader.lastIndexOf('}');
  shader.fragmentShader = `${declarations}${shader.fragmentShader.slice(0, end)}  ${statement}\n}\n`;
}

/** A clone for textures that hold data, not colors: not decoded as sRGB. */
export function createRawTexture(source: Texture): Texture {
  const raw = source.clone();
  raw.colorSpace = '';
  raw.needsUpdate = true;
  return raw;
}
