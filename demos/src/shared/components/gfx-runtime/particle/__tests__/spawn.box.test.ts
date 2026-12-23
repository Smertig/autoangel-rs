import { describe, it, expect } from 'vitest';
import { minimalParticleBody } from '../../__tests__/_fixtures';
import { buildSimConfig } from '../config';
import { createSimState } from '../simulation';
import { spawnParticle } from '../spawn';

function spawnMany(is_surface: boolean) {
  const body = minimalParticleBody();
  Object.assign(body.emitter, { is_surface, shape: { shape: 'box', area_size: [2, 4, 6] } });
  const cfg = buildSimConfig(body, 1, 1);
  return Array.from({ length: 500 }, () => {
    const p = spawnParticle(cfg, createSimState(0), Math.random);
    expect([p.dx, p.dy, p.dz]).toEqual([0, 0, 1]);
    // Share of the way from the center to each face.
    return [p.px / 1, p.py / 2, p.pz / 3];
  });
}

describe('box emitter', () => {
  it('fills the box', () => {
    const points = spawnMany(false);
    for (let axis = 0; axis < 3; axis++) {
      const values = points.map((p) => p[axis]);
      expect(Math.max(...values)).toBeLessThanOrEqual(1);
      expect(Math.max(...values)).toBeGreaterThan(0.9);
      expect(Math.min(...values)).toBeGreaterThanOrEqual(-1);
      expect(Math.min(...values)).toBeLessThan(-0.9);
    }
  });

  it('covers the faces only with is_surface', () => {
    for (const p of spawnMany(true)) {
      expect(p.filter((v) => Math.abs(v) === 1)).toHaveLength(1);
    }
  });
});
