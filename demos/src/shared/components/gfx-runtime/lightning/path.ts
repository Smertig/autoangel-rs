import { buildCurvePath, samplePath, samplePerpendicular } from '../particle/spawn/curve';
import { normalizeInPlace } from '../particle/spawn/cone';
import { lerp } from '../../gfx/util/math';
import type { Noise } from '../../gfx/util/noise';
import type { Vec3 } from '../ribbon';
import type { ElementBody, GfxElement } from '../../gfx/types';

export type LightningBody = Extract<ElementBody, { kind: 'lightning' | 'lightning_ex' }>;
export type LightningFields = LightningBody['fields'];

/** The undisturbed bolt. */
export interface LightningPath {
  /** `along` is the position between the bolt's start (0) and end (1). */
  points: { pos: Vec3; dir: Vec3; along: number }[];
  length: number;
  /** The bolt follows a `curve_move` controller instead of a straight line. */
  curved: boolean;
}

/** Null when the engine draws nothing (`A3DGFXLightning::InitBuf` fails, or
 *  the curve has too few vertices to exist). */
export function buildLightningPath(
  fields: LightningFields,
  kps: GfxElement['key_point_set'],
): LightningPath | null {
  const { segs, light_num } = fields;
  if (segs < 2 || light_num < 1) return null;

  const curve = kps?.keypoints[0]?.controllers
    .map((c) => c.body).find((b) => b.kind === 'curve_move');
  if (curve) {
    const path = buildCurvePath(curve.vertices);
    if (path.points.length === 0) return null;
    // The engine's `lightning_ex` takes interior points one sample off; evenly
    // spaced ones look the same without the uneven first segment.
    const points = Array.from({ length: segs + 1 }, (_, i) =>
      ({ ...samplePath(path, i / segs), along: i / segs }));
    let length = 0;
    for (let i = 1; i < path.points.length; i++) length += distance(path.points[i], path.points[i - 1]);
    return { points, length, curved: true };
  }

  const { start_pos: start, end_pos: end } = fields;
  const dir: Vec3 = [end[0] - start[0], end[1] - start[1], end[2] - start[2]];
  normalizeInPlace(dir);
  // One strip draws all the bolts, running back and forth between the ends.
  const points = Array.from({ length: segs * light_num + 1 }, (_, i) => {
    const step = i % (segs * 2);
    const along = (step <= segs ? step : segs * 2 - step) / segs;
    const pos: Vec3 = [
      lerp(start[0], end[0], along), lerp(start[1], end[1], along), lerp(start[2], end[2], along),
    ];
    return { pos, dir, along };
  });
  return { points, length: distance(start, end), curved: false };
}

function distance(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/** Random sideways offset of every point for an amplitude of 1. The bolt's
 *  ends stay in place. Mirrors `A3DGFXLightning::BuildPath`. */
export function buildOffsets(
  path: LightningPath,
  fields: LightningFields,
  noise: Noise,
  rng: () => number,
): Vec3[] {
  const waves = fields.wave_len > 0 ? path.length / fields.wave_len : 0;
  const start = Math.floor(rng() * 1023);
  return path.points.map(({ dir, along }, i) => {
    if (along === 0 || along === 1) return [0, 0, 0];
    const [turn, size] = noise(start + (i * waves) / fields.segs);
    const side = samplePerpendicular(dir, () => turn);
    const k = applyFilter(fields.filter_type, along, size);
    return [side[0] * k, side[1] * k, side[2] * k];
  });
}

/** Shape of the disturbance along the bolt (engine `FilterType`). */
function applyFilter(type: number | undefined, along: number, value: number): number {
  switch (type) {
    case 0: return 2 * Math.min(along, 1 - along); // triangle; the engine drops the noise here
    case 2: return value * Math.sin(along * Math.PI);
    case 3: return value * Math.min(1, along * 5, (1 - along) * 5); // trapezium
    default: return value; // rectangle
  }
}

/** Value of the animated amplitude (v>=102) or the plain one. */
export function sampleAmplitude(fields: LightningFields, localMs: number): number {
  const track = fields.amplitude_trans;
  if (!track) return fields.amplitude ?? 0;
  let t = localMs - track.start_time;
  if (t <= 0) return track.dest_values[0];
  for (let i = 0; i < track.dest_num; i++) {
    const span = track.trans_times[i];
    if (t < span) return lerp(track.dest_values[i], track.dest_values[i + 1], t / span);
    t -= span;
  }
  return track.dest_values[track.dest_num];
}

/** Start, middle and end value blended at `t` (0..1). */
export function profile(start: number, mid: number, end: number, t: number): number {
  return t < 0.5 ? lerp(start, mid, t * 2) : lerp(mid, end, t * 2 - 1);
}
