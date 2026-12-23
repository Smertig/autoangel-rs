import { normalizeInPlace } from './math';

export type Vec3 = [number, number, number];

/** Flattened curve: `ratios[i]` is the arc-length fraction (0..1) at `points[i]`. */
export interface CurvePath {
  points: Vec3[];
  ratios: number[];
}

/** Points inserted between two neighbouring vertices (engine `_div_num`). */
const DIV_NUM = 5;

export const combine = (a: Vec3, ka: number, b: Vec3, kb: number): Vec3 =>
  [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb];

function bezier(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, t: number): Vec3 {
  const u = 1 - t;
  return combine(
    combine(p0, u * u * u, p1, 3 * u * u * t), 1,
    combine(p2, 3 * u * t * t, p3, t * t * t), 1,
  );
}

/**
 * Mirrors A3DGFXCtrlCurveMove::GenPath: a cubic Bezier through every vertex,
 * flattened to segments. Fewer than 3 vertices give an empty path — the
 * engine doesn't build a curve for them.
 */
export function buildCurvePath(vertices: readonly Vec3[]): CurvePath {
  const n = vertices.length;
  if (n < 3) return { points: [], ratios: [] };

  // Inner vertices: a sixth of the chord between their neighbours.
  // End vertices: the engine offsets the *inner* control point next to them
  // by a third of the end segment.
  const tangent = (i: number) => combine(vertices[i + 1], 1 / 6, vertices[i - 1], -1 / 6);
  const before = (i: number) => combine(vertices[i], 1, tangent(i), -1);
  const after = (i: number) => combine(vertices[i], 1, tangent(i), 1);
  const endOffset = (end: Vec3, inner: Vec3) => combine(end, 1 / 3, inner, -1 / 3);

  const points: Vec3[] = [];
  for (let i = 0; i < n - 1; i++) {
    const c1 = i === 0
      ? combine(before(1), 1, endOffset(vertices[0], vertices[1]), 1)
      : after(i);
    const c2 = i === n - 2
      ? combine(after(i), 1, endOffset(vertices[n - 1], vertices[i]), 1)
      : before(i + 1);
    points.push(vertices[i]);
    for (let j = 1; j <= DIV_NUM; j++) {
      points.push(bezier(vertices[i], c1, c2, vertices[i + 1], j / (DIV_NUM + 1)));
    }
  }
  points.push(vertices[n - 1]);

  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    const [dx, dy, dz] = combine(points[i], 1, points[i - 1], -1);
    lengths.push(lengths[i - 1] + Math.hypot(dx, dy, dz));
  }
  const total = lengths[lengths.length - 1] || 1;
  return { points, ratios: lengths.map((l) => l / total) };
}

/** Mirrors A3DGFXCtrlCurveMove::GetInterpPoint; `dir` is the segment's direction. */
export function samplePath({ points, ratios }: CurvePath, ratio: number): { pos: Vec3; dir: Vec3 } {
  let i = 0;
  while (i < points.length - 2 && ratio > ratios[i + 1]) i++;
  const span = ratios[i + 1] - ratios[i];
  const t = span > 0 ? Math.min(1, (ratio - ratios[i]) / span) : 0;
  const dir = combine(points[i + 1], 1, points[i], -1);
  normalizeInPlace(dir);
  return { pos: combine(points[i], 1 - t, points[i + 1], t), dir };
}
