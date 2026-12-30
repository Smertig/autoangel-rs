import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { minimalParticleElement } from '../../__tests__/_fixtures';
import { ParticleBatch } from '../batch';
import { buildSimConfig } from '../config';
import { createParticleMesh } from '../mesh';
import { createSimState, tickSim } from '../simulation';

/** A copy with `count` particles at (1, 0, 0), which its place turns to (0, 0, -1). */
function copy(count: number, x: number, alpha: number, body: Record<string, unknown> = {}): THREE.InstancedMesh {
  const element = minimalParticleElement();
  Object.assign(element.body, body);
  const cfg = buildSimConfig(element.body, 1, 1);
  const state = createSimState(count);
  tickSim(0, state, cfg, () => 0.5);
  for (const p of state.alive) [p.px, p.py, p.pz] = [1, 0, 0];
  const mesh = createParticleMesh(cfg, element, null, THREE);
  mesh.writeState(state, alpha);
  const place = new THREE.Group();
  place.position.x = x;
  place.rotation.y = Math.PI / 2;
  place.scale.setScalar(2);
  place.add(mesh.object3D);
  place.updateMatrixWorld(true);
  return mesh.object3D;
}

function worldMatrix(mesh: THREE.InstancedMesh, i: number): THREE.Matrix4 {
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(i, matrix);
  return matrix.premultiply(mesh.matrixWorld);
}

describe('ParticleBatch', () => {
  it('puts particles of all copies where the copies have them', () => {
    const copies = [copy(2, 10, 1), copy(1, 30, 0.5)];
    const batch = new ParticleBatch(THREE, copies[0], 8);
    batch.write(copies);

    const { mesh } = batch;
    expect(mesh.count).toBe(3);
    const at = [0, 1, 2].map((i) => new THREE.Vector3().setFromMatrixPosition(worldMatrix(mesh, i)).toArray());
    [[10, 0, -2], [10, 0, -2], [30, 0, -2]].forEach((expected, i) => {
      expected.forEach((value, k) => expect(at[i][k]).toBeCloseTo(value, 5));
    });
    expect([...mesh.geometry.attributes.instanceAlpha.array].slice(0, 3)).toEqual([1, 1, 0.5]);
    batch.dispose();
  });

  it('turns flat particles with the copy, but not those that face the screen', () => {
    const axes = (body: Record<string, unknown>) => {
      const source = copy(1, 0, 1, body);
      const batch = new ParticleBatch(THREE, source, 1);
      batch.write([source]);
      return worldMatrix(batch.mesh, 0).elements.slice(0, 3);
    };
    const expectClose = (actual: number[], expected: number[]) =>
      actual.forEach((value, i) => expect(value).toBeCloseTo(expected[i], 5));
    expectClose(axes({}), [2, 0, 0]);
    expectClose(axes({ no_scale: [true, false] }), [1, 0, 0]);
    expectClose(axes({ three_d_particle: true }), [0, 0, -2]);
  });

  it('hides when there are no particles', () => {
    const source = copy(1, 0, 1);
    const batch = new ParticleBatch(THREE, source, 1);
    batch.write([source]);
    batch.write([]);
    expect(batch.mesh.visible).toBe(false);
  });
});
