import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createBoundAnimator } from '../bound-animator';
import { minimalParticleElement } from './_fixtures';

const moveX = { start_time: 0, end_time: -1, body: { kind: 'move', dir: [1, 0, 0], vel: 1, acc: 0 } };

function element(name: string, overrides: Record<string, unknown> = {}, bind_ele = '', start_time = 0): any {
  return {
    ...minimalParticleElement(), name, bind_ele, repeat_count: 1,
    key_point_set: {
      start_time,
      keypoints: [{
        interpolate_mode: 0, time_span: 1000, position: [0, 0, 0], color: 0xffffffff, scale: 1,
        direction: [0, 0, 0, 1], rad_2d: 0, controllers: [], ...overrides,
      }],
    },
  };
}

const TURNED = [0, 1, 0, 0];

function bind(el: any, siblings: any[]) {
  const animator = createBoundAnimator(el, siblings)!;
  const object = new THREE.Object3D();
  return { animator, object, at: (ms: number) => animator.tickTo(ms, object) };
}

describe('createBoundAnimator', () => {
  it('follows the position and direction of the other element but keeps its own scale', () => {
    const leader = element('leader', { controllers: [moveX], direction: TURNED, scale: 5 });
    const el = element('el', { position: [9, 9, 9], scale: 2 }, 'leader');
    const { at, object } = bind(el, [leader, el]);
    const sample = at(500);
    expect(object.position.toArray()).toEqual([0.5, 0, 0]);
    expect(object.quaternion.toArray()).toEqual(TURNED);
    expect(object.scale.x).toBe(2);
    expect(sample.position).toEqual([0.5, 0, 0]);
  });

  it('counts the time of both elements from their own start', () => {
    const leader = element('leader', { controllers: [moveX] }, '', 200);
    const late = element('late', {}, 'leader', 500);
    const { at, object } = bind(late, [leader]);
    at(100);
    expect(object.position.x).toBeCloseTo(0.4);

    const early = element('early', {}, 'leader');
    const waiting = bind(early, [leader]);
    waiting.at(100);
    expect(waiting.object.visible).toBe(false);
    waiting.at(300);
    expect(waiting.object.visible).toBe(true);
  });

  it('finds the repeat the other element is in when it starts later', () => {
    // Passes of the leader: 0-1000, 1200-2200, 2400-3400 ms.
    const leader = { ...element('leader', { controllers: [moveX] }), repeat_count: 3, repeat_delay: 200 };
    const { at, object, animator } = bind(element('el', { time_span: -1 }, 'leader', 2900), [leader]);
    at(100);
    expect(object.position.x).toBeCloseTo(0.6);
    at(600);
    expect(animator.finished()).toBe(true);

    const between = bind(element('el', { time_span: -1 }, 'leader', 2300), [leader]);
    between.at(0);
    expect(between.object.visible).toBe(false);
  });

  it('ends together with the other element', () => {
    const leader = element('leader');
    const { at, object, animator } = bind(element('el', { time_span: -1 }, 'leader'), [leader]);
    at(900);
    expect([object.visible, animator.finished()]).toEqual([true, false]);
    at(1100);
    expect([object.visible, animator.finished()]).toEqual([false, true]);
  });

  it('follows a chain, and ignores a missing or cyclic binding', () => {
    const first = element('first', { controllers: [moveX] });
    const second = element('second', {}, 'first');
    const chained = bind(element('el', {}, 'second'), [first, second]);
    chained.at(500);
    expect(chained.object.position.x).toBe(0.5);

    const own = { position: [3, 0, 0] };
    const missing = bind(element('el', own, 'nobody'), [first]);
    missing.at(500);
    expect(missing.object.position.x).toBe(3);

    const a = element('a', own, 'b');
    const b = element('b', own, 'a');
    const cyclic = bind(a, [a, b]);
    cyclic.at(500);
    expect(cyclic.object.position.x).toBe(3);
  });
});
