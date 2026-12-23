import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { ensureThree } from '../../model-viewer/internal/three';
import { createDecalMesh } from '../decal/mesh';
import { createGridDecalMesh } from '../grid-decal/mesh';
import { createRibbonMesh } from '../ribbon';
import { loadParticleTexture } from '../texture';
import { minimalParticleElement } from './_fixtures';

vi.mock('../../model-viewer/internal/texture', () => ({
  loadThreeTexture: async () => Object.assign(new THREE.Texture(), { colorSpace: THREE.SRGBColorSpace }),
}));
beforeAll(ensureThree);

/** Whether `object` encodes its output as sRGB. */
function encodesOutput(object: THREE.Object3D): boolean {
  let material!: THREE.Material;
  object.traverse((o) => { material ??= (o as THREE.Mesh).material as THREE.Material; });
  const lib = material.type === 'SpriteMaterial' ? THREE.ShaderLib.sprite : THREE.ShaderLib.basic;
  expect(lib.fragmentShader).toContain('#include <colorspace_fragment>');
  const shader = { uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader };
  material.onBeforeCompile(shader as THREE.WebGLProgramParametersWithUniforms, null!);
  return shader.fragmentShader.includes('#include <colorspace_fragment>');
}

/** The engine multiplies textures and colors as stored, without gamma correction. */
describe('GFX colors', () => {
  const element = (over: object) => ({ ...minimalParticleElement(), ...over }) as any;
  const decal = (type_id: number, body: object = {}) =>
    createDecalMesh({ kind: 'decal', width: 1, height: 1, ...body } as any, element({ type_id }), THREE).object3D;

  it('loads textures without decoding them', async () => {
    const texture = await loadParticleTexture({} as any, new Uint8Array(), 'a.dds') as THREE.Texture;
    expect(texture.colorSpace).toBe(THREE.NoColorSpace);
  });

  it.each([
    ['3D decals', () => decal(100)],
    ['2D decals', () => decal(101)],
    ['2D decals with a depth offset', () => decal(101, { z_offset: 1 })],
    ['billboard decals', () => decal(102)],
    ['grid decals', () => createGridDecalMesh(
      { kind: 'grid_decal_3d', w_number: 0, h_number: 0, vertices: [] } as any, element({}), THREE, null,
    ).object3D],
    ['ribbons', () => createRibbonMesh(2, element({}), new THREE.Texture(), THREE).object3D],
  ])('writes them unchanged with %s', (_, create) => {
    expect(encodesOutput(create())).toBe(false);
  });
});
