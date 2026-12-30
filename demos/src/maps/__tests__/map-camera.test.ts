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

it('jumps over ground that is not loaded once it is, unless the user moves first', () => {
  const heights = new Float32Array([10, 10, NaN, 10, 10, NaN]);
  const map = { width: 200, length: 100, rows: 2, cols: 3, heights } as MapOverview;
  const camera = new MapCamera(THREE, { map, aspect: 1, reducedMotion: true, requestRender: () => {} });
  camera.setView({ eye: [-50, 40, 30], target: [-50, 10, 0] });

  camera.jumpTo(50, 0);
  camera.update(0.01);
  expect(camera.object.position.toArray()).toEqual([-50, 40, 30]);
  expect(camera.destination).toEqual({ x: 50, z: 0 });
  camera.interrupt();
  camera.jumpTo(50, 0);
  heights.set([110], 2);
  heights.set([110], 5);
  camera.update(0.01);
  expect(camera.object.position.x).toBeCloseTo(50);
  expect(camera.object.position.y).toBeCloseTo(90);

  heights.set([NaN], 2);
  camera.jumpTo(60, 0);
  camera.interrupt();
  heights.set([110], 2);
  camera.update(0.01);
  expect(camera.object.position.x).toBeCloseTo(50);
});

it('forgets a jump over ground that is not loaded when it flies elsewhere', () => {
  const heights = new Float32Array([10, 10, NaN, 10, 10, NaN]);
  const map = { width: 200, length: 100, rows: 2, cols: 3, heights } as MapOverview;
  const camera = new MapCamera(THREE, { map, aspect: 1, reducedMotion: false, requestRender: () => {} });
  camera.setView({ eye: [-50, 40, 30], target: [-50, 10, 0] });
  camera.jumpTo(50, 0);
  camera.flyTo({ eye: [-60, 40, 30], target: [-60, 10, 0] });
  heights.set([10], 2);
  heights.set([10], 5);
  camera.update(0.01);
  expect(camera.active).toBe(true);
  expect(camera.object.position.x).toBeLessThan(0);
});
