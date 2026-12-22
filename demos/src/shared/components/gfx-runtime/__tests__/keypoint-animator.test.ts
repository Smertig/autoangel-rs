import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createKeypointAnimator } from '../keypoint-animator';

const ctrl = (body: Record<string, unknown>) => ({ start_time: 0, end_time: -1, body });
const shrink = ctrl({ kind: 'scale', scale_delta: -1, min_scale: 0, max_scale: 10 });
const moveX = ctrl({ kind: 'move', dir: [1, 0, 0], vel: 1, acc: 0 });

function kp(time_span: number, overrides: Record<string, unknown> = {}) {
  return {
    interpolate_mode: 0, time_span, position: [0, 0, 0], color: 0xffffffff, scale: 1,
    direction: [0, 0, 0, 1], rad_2d: 0, controllers: [], ...overrides,
  };
}

function animate(keypoints: any[], repeat_count = 1, repeat_delay = 0) {
  const animator = createKeypointAnimator({
    key_point_set: { start_time: 0, keypoints }, repeat_count, repeat_delay,
  } as any)!;
  const target = new THREE.Object3D();
  return { animator, target, at: (ms: number) => animator.tickTo(ms, target) };
}

describe('createKeypointAnimator', () => {
  it('returns null when the element has no keypoints', () => {
    expect(createKeypointAnimator({ repeat_count: 1, repeat_delay: 0 } as any)).toBeNull();
  });

  it('runs the controllers of a single keypoint, however long it is held', () => {
    for (const span of [1000, -1]) {
      const { at, target } = animate([kp(span, { controllers: [shrink, moveX] })]);
      at(100);
      at(250);
      expect(at(500).scale).toBeCloseTo(0.5);
      expect(target.scale.x).toBeCloseTo(0.5);
      expect(target.position.x).toBeCloseTo(0.5);
    }
  });

  it('continues from the state the previous keypoint left, ignoring own values', () => {
    const keypoints = [
      kp(500, { controllers: [shrink, moveX] }),
      kp(-1, { scale: 9, position: [9, 9, 9], controllers: [moveX] }),
    ];
    const { at, target } = animate(keypoints);
    at(400);
    expect(at(700).scale).toBeCloseTo(0.5);
    expect(target.position.x).toBeCloseTo(0.7);
    // The same when a slow frame skips the first keypoint.
    const skipping = animate(keypoints);
    expect(skipping.at(700).scale).toBeCloseTo(0.5);
    expect(skipping.target.position.x).toBeCloseTo(0.7);
  });

  it('interpolates towards the next keypoint during its own span', () => {
    const half = Math.SQRT1_2;
    const { at, target } = animate([
      kp(100, { interpolate_mode: 1 }),
      kp(100, { interpolate_mode: 1, position: [10, 0, 0], scale: 3, color: 0xff000000,
        direction: [0, half, 0, half] }),
    ]);
    const s = at(50);
    expect(s.position[0]).toBeCloseTo(5);
    expect(s.scale).toBeCloseTo(2);
    expect(s.color).toBe(0xff808080);
    expect(2 * Math.acos(target.quaternion.w)).toBeCloseTo(Math.PI / 4);
    expect(at(150).position[0]).toBeCloseTo(10); // the last one holds its values
  });

  it('hides the element after its last keypoint', () => {
    const { at, target, animator } = animate([kp(100)]);
    at(50);
    expect(target.visible).toBe(true);
    expect(animator.finished()).toBe(false);
    at(150);
    expect(target.visible).toBe(false);
    expect(animator.finished()).toBe(true);
  });

  it('starts over after repeat_delay, repeat_count times', () => {
    const { at, target, animator } = animate([kp(100, { controllers: [shrink] })], 2, 50);
    at(90);
    at(120);
    expect(target.visible).toBe(false); // in the delay
    expect(at(170).scale).toBeCloseTo(0.98);
    expect(target.visible).toBe(true);
    expect(animator.pass()).toBe(1);
    at(260);
    expect(animator.finished()).toBe(true);
  });

  it('repeats endlessly with repeat_count -1', () => {
    const { at, target, animator } = animate([kp(100)], -1);
    at(100_050);
    expect(target.visible).toBe(true);
    expect(animator.finished()).toBe(false);
  });
});
