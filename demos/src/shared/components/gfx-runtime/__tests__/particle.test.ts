import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { spawnParticleRuntime } from '../particle/runtime';
import { minimalParticleBody, minimalParticleElement, minimalSpawnOpts } from './_fixtures';

describe('spawnParticleRuntime', () => {
  it('returns a runtime whose root is added to a parent when tick runs', () => {
    const r = spawnParticleRuntime(minimalParticleBody(), minimalSpawnOpts(THREE));
    expect(r.root).toBeDefined();
    r.tick(0.016);
    r.dispose();
  });

  it('applies gfxScale to the root Object3D', () => {
    const r = spawnParticleRuntime(minimalParticleBody(), minimalSpawnOpts(THREE, { gfxScale: 2.5 }));
    expect(r.root.scale.x).toBeCloseTo(2.5);
    r.dispose();
  });

  it('finished() returns true after timeSpanSec elapses', () => {
    const r = spawnParticleRuntime(minimalParticleBody(), minimalSpawnOpts(THREE, { timeSpanSec: 0.1 }));
    r.tick(0.05);
    expect(r.finished?.()).toBe(false);
    r.tick(0.1);
    expect(r.finished?.()).toBe(true);
    r.dispose();
  });

  it('animates the group position via element key_point_set', () => {
    const kps = {
      start_time: 0,
      keypoints: [
        {
          time_span: 100,
          interpolate_mode: 1,
          color: 0xffffffff,
          position: [0, 0, 0],
          scale: 1,
          direction: [0, 0, 0, 1],
          rad_2d: 0,
          controllers: [],
        },
        {
          time_span: 100,
          interpolate_mode: 1,
          color: 0xffffffff,
          position: [10, 0, 0],
          scale: 1,
          direction: [0, 0, 0, 1],
          rad_2d: 0,
          controllers: [],
        },
      ],
    };
    const element = {
      ...(minimalParticleElement()),
      key_point_set: kps,
    };
    const r = spawnParticleRuntime(
      minimalParticleBody(),
      minimalSpawnOpts(THREE, { element }),
    );
    r.tick(0.05); // 50 ms scaled (gfxSpeed default 1)
    // Midpoint of the 100 ms segment → position x should be ~5.
    // root is the outer group (gfxScale mount); inner group is where the
    // animator writes — position animation lives there.
    expect(r.root.children[0].position.x).toBeCloseTo(5, 1);
    r.dispose();
  });

  it.each([[undefined, 5], [true, 10]])('scales the keypoint position with ScaleNoOff %s', (scale_no_off, x) => {
    const kps = { start_time: 0, keypoints: [{
      time_span: -1, interpolate_mode: 0, color: 0xffffffff, position: [10, 0, 0], scale: 0.5,
      direction: [0, 0, 0, 1], rad_2d: 0, controllers: [],
    }] };
    const element = { ...minimalParticleElement(), key_point_set: kps } as any;
    const r = spawnParticleRuntime(
      { ...minimalParticleBody(), scale_no_off } as any, minimalSpawnOpts(THREE, { element }),
    );
    r.tick(0.01);
    expect(r.root.children[0].position.x).toBeCloseTo(x);
    r.dispose();
  });

  it('keeps particles in place when an unbound emitter moves away', () => {
    const drawn = (is_bind: boolean) => {
      const body = minimalParticleBody();
      Object.assign(body.emitter, { is_bind, emission_rate: 10, ttl: 10 });
      const parent = new THREE.Group();
      const r = spawnParticleRuntime(body, minimalSpawnOpts(THREE, {
        gfxScale: 2, element: { ...minimalParticleElement(), body },
      }));
      parent.add(r.root);
      r.tick(0.11);
      parent.position.x = 100;
      r.tick(0.01);
      parent.updateMatrixWorld();
      let mesh!: THREE.InstancedMesh;
      parent.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) mesh = o as THREE.InstancedMesh; });
      const m = new THREE.Matrix4();
      mesh.getMatrixAt(0, m);
      m.premultiply(mesh.matrixWorld);
      r.dispose();
      return { x: m.elements[12], size: new THREE.Vector3().setFromMatrixScale(m).x };
    };
    expect(drawn(true).x).toBeCloseTo(100);
    expect(drawn(false).x).toBeCloseTo(0);
    expect(drawn(false).size).toBeCloseTo(drawn(true).size);
  });
});
