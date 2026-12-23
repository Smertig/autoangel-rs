import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { spawnElementRuntime } from '../../registry';
import { minimalParticleElement, minimalSpawnOpts } from '../../__tests__/_fixtures';

function spawnLight(color: number, overrides: Record<string, unknown> = {}) {
  const body = { kind: 'light' } as any;
  const element = {
    ...minimalParticleElement(),
    body,
    key_point_set: {
      start_time: 0,
      keypoints: [{
        interpolate_mode: 0, time_span: 1000, position: [1, 2, 3], color, scale: 1,
        direction: [0, 0, 0, 1], rad_2d: 0, controllers: [],
      }],
    },
  } as any;
  const runtime = spawnElementRuntime(body, minimalSpawnOpts(THREE, { element, ...overrides }));
  const scene = new THREE.Scene();
  scene.add(runtime.root);
  const light = scene.getObjectByProperty('isPointLight', true) as THREE.PointLight;
  return { runtime, scene, light };
}

describe('light runtime', () => {
  it('shines from the keypoint in its color', () => {
    const { runtime, scene, light } = spawnLight(0xff3366cc);
    runtime.tick(0.1);
    scene.updateMatrixWorld();
    expect(light.getWorldPosition(new THREE.Vector3()).toArray()).toEqual([1, 2, 3]);
    expect(light.color.getHex()).toBe(0x3366cc);
    expect(light.intensity).toBeCloseTo(5 * Math.PI);
  });

  it('dims with the keypoint and the enclosing GFX, never above opaque', () => {
    const alpha = { value: 0.5 };
    const { runtime, light } = spawnLight(0x80ffffff, { alpha });
    runtime.tick(0.1);
    expect(light.intensity).toBeCloseTo(5 * Math.PI * (128 / 255) * 0.5);
    alpha.value = 4;
    runtime.tick(0.1);
    expect(light.intensity).toBeCloseTo(5 * Math.PI);
  });

  it('leaves the scene when disposed', () => {
    const { runtime, scene } = spawnLight(0xffffffff);
    runtime.dispose();
    expect(scene.getObjectByProperty('isPointLight', true)).toBeUndefined();
  });

  it('finishes with its keypoints', () => {
    const { runtime } = spawnLight(0xffffffff);
    runtime.tick(0.5);
    expect(runtime.finished!()).toBe(false);
    runtime.tick(0.6);
    expect(runtime.finished!()).toBe(true);
  });
});
