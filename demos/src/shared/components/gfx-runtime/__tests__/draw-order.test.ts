import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { spawnElementRuntime } from '../registry';
import { minimalParticleElement, minimalSpawnOpts } from './_fixtures';

describe('draw order of an element', () => {
  function meshOf(overrides: Record<string, unknown>): THREE.Mesh {
    const el = { ...minimalParticleElement(), z_enable: 1, render_layer: 0, ...overrides };
    const { root } = spawnElementRuntime(el.body, minimalSpawnOpts(THREE, { element: el }));
    let mesh!: THREE.Mesh;
    root.traverse((o: THREE.Mesh) => { if (o.material) mesh = o; });
    return mesh;
  }

  it('goes from the back layers over the normal one to the front layers', () => {
    const orders = [7, 5, 3, 1, 0, 2, 4, 6, 8].map((render_layer) => meshOf({ render_layer }).renderOrder);
    expect(orders).toEqual([-4, -3, -2, -1, 0, 1, 2, 3, 4]);
    expect(meshOf({ render_layer: 7, warp: 1 }).renderOrder).toBeGreaterThan(4);
  });

  it('draws both sides of a surface at once', () => {
    const el = { ...minimalParticleElement(), type_id: 100, body: { kind: 'decal', width: 1, height: 1 } };
    const { root } = spawnElementRuntime(el.body as never, minimalSpawnOpts(THREE, { element: el }));
    const materials: THREE.Material[] = [];
    root.traverse((o: THREE.Mesh) => { if (o.material) materials.push(o.material as THREE.Material); });
    expect(materials.map((m) => m.forceSinglePass)).toEqual([true]);
  });

  it('ignores the depth of the scene with ZEnable 0', () => {
    expect((meshOf({ z_enable: 0 }).material as THREE.Material).depthTest).toBe(false);
    expect((meshOf({ z_enable: 1 }).material as THREE.Material).depthTest).toBe(true);
  });
});
