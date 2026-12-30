// @vitest-environment jsdom
import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { MapCamera } from '../map-camera';
import { MapGestures } from '../map-gestures';
import type { MapOverview } from '../worker-protocol';

const [WIDTH, HEIGHT] = [800, 600];
/** Ground at 10 m with a wide hill 100 m high in the middle. */
function hill(): MapOverview {
  const side = 129;
  const heights = new Float32Array(side * side);
  for (let i = 0; i < heights.length; i++) {
    const [x, z] = [(i % side) / 64 - 1, Math.floor(i / side) / 64 - 1];
    heights[i] = 10 + 100 * Math.exp(-8 * (x * x + z * z));
  }
  return { width: 1024, length: 1024, rows: side, cols: side, heights } as MapOverview;
}

describe('MapGestures', () => {
  let camera: MapCamera;
  let gestures: MapGestures;
  let canvas: HTMLElement;

  beforeEach(() => {
    canvas = document.createElement('canvas');
    canvas.setPointerCapture = () => {};
    canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: WIDTH, height: HEIGHT }) as DOMRect;
    Object.defineProperty(canvas, 'clientHeight', { value: HEIGHT });
    camera = new MapCamera(THREE, {
      map: hill(), aspect: WIDTH / HEIGHT, reducedMotion: true, requestRender: () => {},
    });
    camera.setView({ eye: [0, 200, 400], target: [0, 60, 0] });
    gestures = new MapGestures(THREE, canvas, camera, (ray) => {
      const distance = camera.groundDistance(ray.origin, ray.direction, 5000);
      return distance === null ? null : ray.at(distance, new THREE.Vector3());
    }, { smooth: false, requestRender: () => {} });
  });

  function pointer(type: string, x: number, y: number, init: PointerEventInit = {}) {
    canvas.dispatchEvent(new PointerEvent(`pointer${type}`, { pointerId: 1, buttons: 1, clientX: x, clientY: y, ...init }));
  }

  function groundUnder(x: number, y: number): THREE.Vector3 {
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2((x / WIDTH) * 2 - 1, 1 - (y / HEIGHT) * 2), camera.object);
    const { origin, direction } = raycaster.ray;
    return raycaster.ray.at(camera.groundDistance(origin, direction, 5000)!, new THREE.Vector3());
  }

  function onScreen(point: THREE.Vector3): [number, number] {
    const p = point.clone().project(camera.object);
    return [((p.x + 1) / 2) * WIDTH, ((1 - p.y) / 2) * HEIGHT];
  }

  function expectAt(point: THREE.Vector3, x: number, y: number) {
    const [left, top] = onScreen(point);
    expect(left).toBeCloseTo(x, 1);
    expect(top).toBeCloseTo(y, 1);
  }

  it('keeps the grabbed place under the pointer, on a slope too', () => {
    const place = groundUnder(300, 350);
    const height = camera.object.position.y;
    pointer('down', 300, 350);
    pointer('move', 500, 420);
    expectAt(place, 500, 420);
    expect(camera.object.position.y).toBe(height);
  });

  it('does not fly away when the ground is dragged into the sky', () => {
    const place = groundUnder(400, 300);
    const eye = camera.object.position.clone();
    pointer('down', 400, 300);
    pointer('move', 400, 0);
    expect(camera.object.position.distanceTo(eye)).toBeLessThan(3 * place.distanceTo(eye));
  });

  it('turns around the pressed place', () => {
    const place = groundUnder(250, 380);
    const distance = camera.object.position.distanceTo(place);
    pointer('down', 250, 380, { buttons: 2 });
    pointer('move', 330, 400, { buttons: 2 });
    expectAt(place, 250, 380);
    expect(camera.object.position.distanceTo(place)).toBeCloseTo(distance, 3);
    expect(camera.yaw).toBeLessThan(0);
    expect(camera.pitch).toBeLessThan(Math.atan2(-140, 400));
  });

  it('comes closer to the place under the wheel', () => {
    const place = groundUnder(600, 400);
    const distance = camera.object.position.distanceTo(place);
    canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -200, clientX: 600, clientY: 400 }));
    expect(gestures.active).toBe(true);
    gestures.update(0.016);
    expect(gestures.active).toBe(false);
    expectAt(place, 600, 400);
    expect(camera.object.position.distanceTo(place)).toBeCloseTo(distance * 0.85 ** 2, 3);
  });

  it('zooms and turns by two fingers, then goes on with one', () => {
    const place = groundUnder(400, 350);
    const distance = camera.object.position.distanceTo(place);
    const touch = { pointerType: 'touch' };
    pointer('down', 350, 350, touch);
    pointer('down', 450, 350, { ...touch, pointerId: 2 });
    pointer('move', 300, 350, touch);
    pointer('move', 500, 350, { ...touch, pointerId: 2 });
    expectAt(place, 400, 350);
    expect(camera.object.position.distanceTo(place)).toBeCloseTo(distance / 2, 3);

    pointer('move', 400, 250, touch);
    pointer('move', 400, 450, { ...touch, pointerId: 2 });
    expect(Math.abs(camera.yaw)).toBeCloseTo(Math.PI / 2, 3);

    pointer('up', 400, 450, { ...touch, pointerId: 2 });
    const next = groundUnder(400, 250);
    pointer('move', 420, 260, touch);
    expectAt(next, 420, 260);
  });

  it('follows two fingers sideways', () => {
    const place = groundUnder(400, 350);
    const touch = { pointerType: 'touch' };
    pointer('down', 350, 350, touch);
    pointer('down', 450, 350, { ...touch, pointerId: 2 });
    pointer('move', 400, 350, touch);
    pointer('move', 500, 350, { ...touch, pointerId: 2 });
    expectAt(place, 450, 350);
  });

  it('goes on from where keys have moved the camera', () => {
    pointer('down', 400, 350);
    pointer('move', 420, 350);
    camera.setKey('KeyW', true);
    camera.update(0.05);
    camera.releaseKeys();
    const place = groundUnder(420, 350);
    pointer('move', 440, 360);
    expectAt(place, 440, 360);

    const wheel = () => canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, clientX: 600, clientY: 400 }));
    wheel();
    camera.setView({ eye: [300, 200, 300], target: [100, 60, 0] });
    const { x, y, z } = camera.object.position;
    gestures.update(0.016);
    expect(camera.object.position.toArray()).toEqual([x, y, z]);
    const next = groundUnder(600, 400);
    wheel();
    gestures.update(0.016);
    expectAt(next, 600, 400);
  });

  it('turns when the right button joins the left one', () => {
    pointer('down', 400, 350);
    pointer('move', 420, 350);
    const place = groundUnder(420, 350);
    pointer('move', 420, 350, { buttons: 3 });
    pointer('move', 500, 350, { buttons: 3 });
    expect(camera.yaw).not.toBe(0);
    expectAt(place, 420, 350);
  });

  it('lets the map go when the pointer is lost', () => {
    pointer('down', 400, 350);
    canvas.dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: 1 }));
    const eye = camera.object.position.toArray();
    pointer('move', 600, 350);
    expect(camera.object.position.toArray()).toEqual(eye);
  });

  it('does not go under the ground', () => {
    pointer('down', 400, 300, { buttons: 2 });
    pointer('move', 400, -200, { buttons: 2 });
    const { x, y, z } = camera.object.position;
    expect(camera.groundDistance(new THREE.Vector3(x, y, z), new THREE.Vector3(0, -1, 0), 1)).toBeNull();
  });
});

describe('MapCamera', () => {
  it('reads back the view it was given', () => {
    const camera = new MapCamera(THREE, {
      map: hill(), aspect: 1, reducedMotion: true, requestRender: () => {},
    });
    camera.setView({ eye: [300, 150, 300], target: [100, 60, 100] });
    const { eye, target } = camera.view;
    camera.setView({ eye, target });
    expect(camera.view.target.map((v) => Math.round(v))).toEqual(target.map((v) => Math.round(v)));
    expect(camera.yaw).toBeCloseTo(Math.PI / 4);
  });

  it('keeps its height when it flies over a hill lower than the camera', () => {
    const camera = new MapCamera(THREE, {
      map: hill(), aspect: 1, reducedMotion: true, requestRender: () => {},
    });
    camera.setView({ eye: [0, 200, 400], target: [0, 150, 0] });
    camera.setKey('KeyW', true);
    for (let i = 0; i < 60; i++) camera.update(0.05);
    expect(camera.object.position.z).toBeLessThan(100);
    expect(camera.object.position.y).toBe(200);
  });
});
