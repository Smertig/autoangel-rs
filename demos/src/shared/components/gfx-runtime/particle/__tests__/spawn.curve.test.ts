import { describe, it, expect } from 'vitest';
import golden from '../../../../../../../test_data/gfx/particle_curve_v103.gfx.json';
import { buildSimConfig } from '../config';
import { createSimState } from '../simulation';
import { spawnParticle } from '../spawn';
import { buildCurvePath } from '../../../gfx/util/curve';

type Vec3 = [number, number, number];

function makeCfg(shape: Record<string, unknown> = {}, isSurface = false, vertices?: Vec3[]) {
  // Real curve emitter: a 4-vertex curve in the x = 0 plane.
  const body = structuredClone(golden.elements[0].body) as any;
  Object.assign(body.emitter.shape, shape);
  body.emitter.is_surface = isSurface;
  if (vertices) body.emitter.shape.key_point.controllers[0].body.vertices = vertices;
  return buildSimConfig(body, 1, 1);
}

function spawnMany(cfg: ReturnType<typeof makeCfg>, count: number, rng = Math.random): Vec3[] {
  const state = createSimState(0);
  return Array.from({ length: count }, () => {
    const p = spawnParticle(cfg, state, rng);
    return [p.px, p.py, p.pz];
  });
}

const LINE: Vec3[] = [[0, 0, 0], [0, 0, 1], [0, 0, 2]];

describe('buildCurvePath', () => {
  it('passes through every vertex, with 5 points between neighbours', () => {
    const vertices: Vec3[] = [[0, 0, 0], [1, 2, 0], [3, 2, 1], [4, 0, 0]];
    const { points, ratios } = buildCurvePath(vertices);
    expect(points).toHaveLength(19);
    vertices.forEach((v, i) => expect(points[i * 6]).toEqual(v));
    expect(ratios[0]).toBe(0);
    expect(ratios[18]).toBe(1);
  });

  it('matches the engine control points on a bent curve', () => {
    // Corners by GenPath: (0,0) (1/3,2/3) (2/3,1) (1,1) (4/3,1) (5/3,2/3) (2,0),
    // where the end ones are offset from the inner corner next to them.
    const { points } = buildCurvePath([[0, 0, 0], [1, 1, 0], [2, 0, 0]]);
    expect(points[3][0]).toBeCloseTo(0.5);
    expect(points[3][1]).toBeCloseTo(0.75);
    expect(points[9][0]).toBeCloseTo(1.5);
    expect(points[9][1]).toBeCloseTo(0.75);
  });

  it('is empty below 3 vertices', () => {
    expect(buildCurvePath([[0, 0, 0], [1, 0, 0]]).points).toEqual([]);
  });
});

describe('spawnCurve', () => {
  it('spreads particles along the whole curve of a real emitter', () => {
    const pos = spawnMany(makeCfg({ radius: 0 }), 500);
    const z = pos.map((p) => p[2]);
    expect(Math.min(...z)).toBeLessThan(-0.1);
    expect(Math.max(...z)).toBeGreaterThan(0.18);
    for (const [x, y] of pos) {
      expect(x).toBe(0);
      expect(y).toBeGreaterThan(1.8);
      expect(y).toBeLessThan(1.91);
    }
  });

  it('offsets by up to radius across the curve, exactly radius with IsSurface', () => {
    const dist = (isSurface: boolean) =>
      spawnMany(makeCfg({ radius: 0.5 }, isSurface, LINE), 200).map(([x, y]) => Math.hypot(x, y));
    for (const d of dist(true)) expect(d).toBeCloseTo(0.5);
    const inside = dist(false);
    expect(Math.max(...inside)).toBeLessThanOrEqual(0.5);
    expect(Math.min(...inside)).toBeLessThan(0.25);
  });

  it('offsets across a vertical curve too', () => {
    const cfg = makeCfg({ radius: 0.5 }, true, [[0, 0, 0], [0, 1, 0], [0, 2, 0]]);
    for (const [x, , z] of spawnMany(cfg, 50)) expect(Math.hypot(x, z)).toBeCloseTo(0.5);
  });

  it('steps in order from start to end, then wraps', () => {
    const cfg = makeCfg(
      { radius: 0, is_avg_gen: true, avg_gen_seg: 10, is_avg_gen_seq: true }, false, LINE,
    );
    const z = spawnMany(cfg, 12).map((p) => p[2]);
    [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.6, 1.8, 2, 0].forEach((want, i) => {
      expect(z[i]).toBeCloseTo(want);
    });
  });

  it('picks random steps when not sequential', () => {
    const cfg = makeCfg(
      { radius: 0, is_avg_gen: true, avg_gen_seg: 4, is_avg_gen_seq: false }, false, LINE,
    );
    for (const [, , z] of spawnMany(cfg, 50)) expect((z * 2) % 1).toBeCloseTo(0);
  });

  it('stays finite with repeated vertices', () => {
    const cfg = makeCfg({ radius: 0.5 }, true, [[1, 1, 1], [1, 1, 1], [1, 1, 1]]);
    for (const p of spawnMany(cfg, 10, () => 0)) expect(p).toEqual([1, 1, 1]);
  });

  it('falls back to the origin without a curve', () => {
    expect(spawnMany(makeCfg({}, false, [[1, 1, 1]]), 1)).toEqual([[0, 0, 0]]);
  });
});
