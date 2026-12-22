import type { Vector3 } from 'three';

/** Edge points of the trail at one moment. */
export interface TrailKey {
  a: Vector3;
  b: Vector3;
  /** Time left, ms. The key is dropped at 0. */
  life: number;
  rgba: readonly [number, number, number, number];
}

/** The engine's line buffer; the oldest key gives way to a new one. Its spline
 *  buffer has no limit. */
export const MAX_LINE_KEYS = 256;

/** Points the engine draws per spline key (`SplineTrailList`). */
const SPLINE_STEPS = 10;

/** Take `ms` off every key; one that runs out goes together with all the older
 *  ones. Mirrors `LineTrailList::Tick`. */
export function ageKeys(keys: TrailKey[], ms: number): void {
  let dead = -1;
  keys.forEach((key, i) => {
    key.life -= ms;
    if (key.life <= 0) dead = i;
  });
  keys.splice(0, dead + 1);
}

/** Keys with `SPLINE_STEPS` points per gap along a Catmull-Rom spline. */
export function smoothKeys(keys: readonly TrailKey[]): TrailKey[] {
  const rows: TrailKey[] = [];
  const last = keys.length - 1;
  for (let i = 0; i < last; i++) {
    for (let step = 0; step < SPLINE_STEPS; step++) {
      const t = step / SPLINE_STEPS;
      const from = keys[i], to = keys[i + 1];
      const mix = (x: number, y: number) => x + (y - x) * t;
      rows.push({
        a: hermite(keys, 'a', i, t),
        b: hermite(keys, 'b', i, t),
        life: mix(from.life, to.life),
        rgba: [0, 1, 2, 3].map((c) => mix(from.rgba[c], to.rgba[c])) as unknown as TrailKey['rgba'],
      });
    }
  }
  if (last >= 0) rows.push(keys[last]);
  return rows;
}

/** `A3DHermiteSpline::Interpolate` between points `i` and `i + 1`. */
function hermite(keys: readonly TrailKey[], edge: 'a' | 'b', i: number, t: number): Vector3 {
  const point = (k: number) => keys[Math.min(Math.max(k, 0), keys.length - 1)][edge];
  const tangent = (k: number) => point(k + 1).clone().sub(point(k - 1)).multiplyScalar(0.5);
  const t2 = t * t, t3 = t2 * t;
  return point(i).clone().multiplyScalar(2 * t3 - 3 * t2 + 1)
    .addScaledVector(point(i + 1), -2 * t3 + 3 * t2)
    .addScaledVector(tangent(i), t3 - 2 * t2 + t)
    .addScaledVector(tangent(i + 1), t3 - t2);
}
