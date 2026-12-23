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

  it('draws scale noise on top of the scale without accumulating it', () => {
    const noise = { buf_len: 64, amplitude: 0.5, wave_len: 20, persistence: 0.5, octave_num: 2 };
    const flicker = ctrl({ kind: 'sca_noise', noise });
    const { at, target } = animate([
      kp(1000, { controllers: [shrink, flicker] }),
      kp(-1, { controllers: [shrink] }),
    ]);
    const extra = Array.from({ length: 90 }, (_, i) => {
      const scale = at(i * 10).scale;
      expect(target.scale.x).toBe(scale);
      return scale - (1 - i / 100);
    });
    expect(Math.min(...extra)).toBeGreaterThanOrEqual(-1e-9);
    expect(Math.max(...extra)).toBeLessThanOrEqual(0.5);
    expect(new Set(extra.map((v) => v.toFixed(4))).size).toBeGreaterThan(10);
    // The scale itself is down to 0; what is left is the last noise value.
    const held = at(1200).scale;
    expect(held).toBeGreaterThan(0);
    expect(at(5000).scale).toBeCloseTo(held);
  });

  it('repeats endlessly with repeat_count -1', () => {
    const { at, target, animator } = animate([kp(100)], -1);
    at(100_050);
    expect(target.visible).toBe(true);
    expect(animator.finished()).toBe(false);
  });

  it('moves along a curve for the length of the keypoint', () => {
    const curve = ctrl({ kind: 'curve_move', calc_dir: false, vertices: [[5, 0, 0], [5, 1, 0], [5, 2, 0]] });
    const { at, target } = animate([
      kp(1000, { position: [9, 9, 9], controllers: [curve] }),
      kp(-1, { controllers: [moveX] }),
    ]);
    at(0);
    expect(target.position.toArray()).toEqual([5, 0, 0]);
    at(500);
    expect(target.position.y).toBeCloseTo(1);
    expect(target.quaternion.w).toBe(1);
    // The next keypoint goes on from the curve's end.
    at(1500);
    expect(target.position.x).toBeCloseTo(5.5);
    expect(target.position.y).toBeCloseTo(2);
  });

  it('stays at the start of a curve in an endless keypoint', () => {
    const curve = ctrl({ kind: 'curve_move', calc_dir: false, vertices: [[5, 0, 0], [5, 1, 0], [5, 2, 0]] });
    const { at, target } = animate([kp(-1, { controllers: [curve] })]);
    at(10000);
    expect(target.position.toArray()).toEqual([5, 0, 0]);
  });

  it('orbits around a pivot carried along a curve', () => {
    const curve = ctrl({ kind: 'curve_move', calc_dir: false, vertices: [[1, 0, 0], [1, 5, 0], [1, 10, 0]] });
    const orbit = ctrl({ kind: 'revol', pos: [0, 0, 0], axis: [0, 0, 1], vel: Math.PI / 2, acc: 0 });
    const { at, target } = animate([kp(1000, { position: [1, 0, 0], controllers: [curve, orbit] })]);
    at(999.999);
    // Curve offset (0, 10) moves the pivot, so a quarter turn gives (0, 11).
    expect(target.position.x).toBeCloseTo(0, 2);
    expect(target.position.y).toBeCloseTo(11, 2);
  });

  it.each([
    ['level', [1, 0, 0]], ['backwards', [0, 0, -1]], ['up', [0, 1, 0]], ['down', [0, -1, 0]],
    ['askew', [-0.6, 0.48, -0.64]],
  ])('turns +Z along a curve with calc_dir: %s', (_name, d) => {
    const vertices = [0, 1, 2].map((k) => (d as number[]).map((v) => v * k));
    const { at, target } = animate([
      kp(1000, { controllers: [ctrl({ kind: 'curve_move', calc_dir: true, vertices })] }),
    ]);
    at(400);
    const z = new THREE.Vector3(0, 0, 1).applyQuaternion(target.quaternion);
    z.toArray().forEach((v, k) => expect(v).toBeCloseTo((d as number[])[k], 5));
    expect(target.quaternion.length()).toBeCloseTo(1, 5);
  });
});
