import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { spawnWithStartDelay } from '../start-delay';
import { minimalParticleElement, minimalSpawnOpts } from './_fixtures';
import type { SpawnOpts } from '../types';

function setup(startMs: number, overrides: Partial<SpawnOpts> = {}) {
  const element = { ...minimalParticleElement(), key_point_set: { start_time: startMs, keypoints: [] } };
  const inner = { root: new THREE.Group(), tick: vi.fn(), dispose: vi.fn(), finished: () => false };
  const spawn = vi.fn((_opts: SpawnOpts) => inner);
  const rt = spawnWithStartDelay({ ...minimalSpawnOpts(THREE), element, ...overrides } as SpawnOpts, spawn);
  return { rt, inner, spawn };
}

describe('spawnWithStartDelay', () => {
  it('returns the runtime itself when there is no delay', () => {
    const { rt, inner } = setup(0);
    expect(rt).toBe(inner);
  });

  it('hides and holds the runtime, then starts it with the leftover time', () => {
    const { rt, inner } = setup(450);
    rt.tick(0.4);
    expect(inner.root.visible).toBe(false);
    expect(inner.tick).not.toHaveBeenCalled();
    rt.tick(0.1);
    expect(inner.root.visible).toBe(true);
    expect(inner.tick.mock.calls[0][0]).toBeCloseTo(0.05);
    rt.tick(0.2);
    expect(inner.tick).toHaveBeenLastCalledWith(0.2);
  });

  it('leaves the visibility of its root to the caller', () => {
    const { rt } = setup(100);
    rt.root.visible = false;
    rt.tick(1);
    expect(rt.root.visible).toBe(false);
  });

  it('is unfinished while it waits, even if the runtime would be finished', () => {
    const { rt, inner } = setup(1000);
    inner.finished = () => true;
    rt.tick(0.5);
    expect(rt.finished!()).toBe(false);
    rt.tick(0.5);
    expect(rt.finished!()).toBe(true);
  });

  it('finishes without starting when the time span ends first', () => {
    const { rt, inner } = setup(1000, { timeSpanSec: 0.5 });
    expect(rt.finished!()).toBe(false);
    rt.tick(0.5);
    expect(rt.finished!()).toBe(true);
    expect(inner.tick).not.toHaveBeenCalled();
  });

  it('measures the delay in GFX time and takes it off the time span', () => {
    const { rt, inner, spawn } = setup(1000, { gfxSpeed: 2, timeSpanSec: 2 });
    expect(spawn.mock.calls[0][0].timeSpanSec).toBeCloseTo(1.5);
    rt.tick(0.6);
    expect(inner.root.visible).toBe(true);
  });
});
