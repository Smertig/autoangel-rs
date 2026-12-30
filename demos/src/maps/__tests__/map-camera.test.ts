import * as THREE from 'three';
import { expect, it } from 'vitest';
import { MapCamera } from '../map-camera';
import type { MapOverview } from '../worker-protocol';

it('moves straight between the ground and the highest place', () => {
  const map = { width: 1000, length: 1000, rows: 2, cols: 2, heights: new Float32Array(4).fill(50) } as MapOverview;
  const camera = new MapCamera(THREE, { map, aspect: 1, reducedMotion: true, requestRender: () => {} });
  camera.setView({ eye: [30, 200, 40], target: [0, 50, 0] });
  const { yaw, pitch, elevation } = camera;

  camera.setElevation(0);
  expect(camera.object.position.toArray()).toEqual([30, 52, 40]);
  expect(camera.elevation).toBe(0);
  camera.setElevation(1);
  expect(camera.object.position.y).toBeCloseTo(1300);
  // A key held at the same time does not pull the camera away.
  camera.setKey('KeyE', true);
  camera.setElevation(elevation);
  camera.update(0.05);
  expect(camera.object.position.y).toBeCloseTo(200);
  expect([camera.yaw, camera.pitch]).toEqual([yaw, pitch]);
});
