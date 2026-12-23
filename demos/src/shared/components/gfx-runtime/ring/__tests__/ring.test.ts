import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { spawnRingRuntime } from '../runtime';
import { minimalParticleElement, minimalSpawnOpts } from '../../__tests__/_fixtures';

function drawRing(overrides: Record<string, unknown> = {}, kp: Record<string, unknown> = {}) {
  const body = {
    kind: 'ring', radius: 2, height: 2, pitch: 0, sects: 4,
    no_rad_scale: false, no_hei_scale: false, org_at_center: true, ...overrides,
  } as any;
  const key_point_set = { start_time: 0, keypoints: [{
    time_span: -1, interpolate_mode: 0, color: 0xffffffff, position: [0, 0, 0], scale: 1,
    direction: [0, 0, 0, 1], rad_2d: 0, controllers: [], ...kp,
  }] };
  const element = { ...minimalParticleElement(), body, key_point_set };
  const source = new THREE.Texture();
  const runtime = spawnRingRuntime(body, minimalSpawnOpts(THREE, {
    element, preloadedTextures: new Map([['gfx/textures/test.dds', source]]),
  }));
  runtime.tick(0.01);
  runtime.root.updateMatrixWorld(true);
  let mesh!: THREE.Mesh;
  runtime.root.traverse((o: THREE.Object3D) => { if ((o as THREE.Mesh).isMesh) mesh = o as THREE.Mesh; });
  const { position } = mesh.geometry.attributes;
  /** Vertex `side` (0 = lower edge) of section border `i`. */
  const vertex = (i: number, side: number) =>
    new THREE.Vector3().fromBufferAttribute(position as THREE.BufferAttribute, i * 2 + side)
      .applyMatrix4(mesh.matrixWorld).toArray().map((v) => Math.round(v * 1000) / 1000 + 0);
  return { vertex, mesh };
}

describe('spawnRingRuntime', () => {
  it('stands around +Y and closes', () => {
    const { vertex, mesh } = drawRing();
    expect(vertex(0, 0)).toEqual([2, -1, 0]);
    expect(vertex(0, 1)).toEqual([2, 1, 0]);
    expect(vertex(1, 0)).toEqual([0, -1, 2]);
    expect(vertex(4, 0)).toEqual(vertex(0, 0));
    expect(mesh.geometry.drawRange.count).toBe(4 * 6);
  });

  it('stands on its origin without org_at_center', () => {
    const { vertex } = drawRing({ org_at_center: false });
    expect([vertex(0, 0)[1], vertex(0, 1)[1]]).toEqual([0, 2]);
  });

  it('leans by the pitch, at most to a point', () => {
    const cone = drawRing({ pitch: Math.PI / 4 });
    expect([cone.vertex(0, 0)[0], cone.vertex(0, 1)[0]]).toEqual([3, 1]);
    const steep = drawRing({ pitch: 1.5 });
    expect([steep.vertex(0, 0)[0], steep.vertex(0, 1)[0]]).toEqual([4, 0]);
  });

  it('scales only the axes that allow it', () => {
    expect(drawRing({}, { scale: 3 }).vertex(0, 1)).toEqual([6, 3, 0]);
    expect(drawRing({ no_rad_scale: true }, { scale: 3 }).vertex(0, 1)).toEqual([2, 3, 0]);
    expect(drawRing({ no_hei_scale: true }, { scale: 3 }).vertex(0, 1)).toEqual([6, 1, 0]);
    expect(drawRing({ no_rad_scale: true, no_hei_scale: true }, { scale: 0 }).vertex(0, 1)).toEqual([2, 1, 0]);
  });

  it('has 36 sections by default', () => {
    expect(drawRing({ sects: 0 }).mesh.geometry.drawRange.count).toBe(36 * 6);
  });
});
