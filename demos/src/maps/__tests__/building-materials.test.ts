import * as THREE from 'three';
import { expect, it } from 'vitest';
import { BuildingMaterials } from '../building-materials';
import { Fades } from '../fades';
import type { TextureLoader } from '../texture-loader';

it('loads the textures in view first, then the rest that is still needed', async () => {
  const requested: string[] = [];
  const finish: Array<() => void> = [];
  const loader = {
    load: (path: string) => new Promise((resolve) => {
      requested.push(path);
      finish.push(() => resolve(new THREE.Texture()));
    }),
  } as unknown as TextureLoader;
  const materials = new BuildingMaterials(THREE, loader, {} as never, {} as never, new Fades(true), () => {}, { sketch: () => {}, baked: false });
  const draw = (material: THREE.Material) => (material.onBeforeRender as () => void)();

  materials.acquire('behind');
  materials.acquire('gone');
  const seen = materials.acquire('seen');
  draw(seen);
  draw(seen);
  materials.loadRest();
  expect(requested).toEqual(['seen']);
  expect(materials.pending).toBe(3);

  materials.release('gone');
  finish[0]();
  await new Promise((resolve) => setTimeout(resolve));
  materials.loadRest();
  expect(requested).toEqual(['seen', 'behind']);
  finish[1]();
  await new Promise((resolve) => setTimeout(resolve));
  expect(materials.pending).toBe(0);
});
