import type { ElementBody } from '../../gfx/types';
import type { KpController } from '../../gfx/util/gfxTypes';
import { hasMotionAffector, resolvePoolSize, type ShapeCfg, type SimConfig } from './simulation';
import { buildCurvePath } from '../../gfx/util/curve';

type ParticleBody = Extract<ElementBody, { kind: 'particle' }>;

const halve = (size: readonly [number, number, number]): [number, number, number] =>
  [size[0] / 2, size[1] / 2, size[2] / 2];

function buildShapeCfg(emitter: ParticleBody['emitter']): ShapeCfg {
  const s = emitter.shape;
  switch (s.shape) {
    case 'point':
      return { kind: 'point' };
    case 'box':
      return { kind: 'box', halfSize: halve(s.area_size), isSurface: emitter.is_surface ?? false };
    case 'ellipsoid':
      return {
        kind: 'ellipsoid',
        halfSize: halve(s.area_size),
        isSurface: emitter.is_surface ?? false,
        isAvgGen: s.is_avg_gen ?? false,
        alphaSeg: Math.max(1, s.alpha_seg ?? 10),
        betaSeg: Math.max(1, s.beta_seg ?? 10),
      };
    case 'cylinder':
      return {
        kind: 'cylinder',
        halfSize: halve(s.area_size),
        isSurface: emitter.is_surface ?? false,
        isAvgGen: s.is_avg_gen ?? false,
        alphaSeg: Math.max(1, s.alpha_seg ?? 10),
        betaSeg: Math.max(1, s.beta_seg ?? 10),
      };
    case 'curve': {
      const curve = s.key_point.controllers
        .map((c) => c.body)
        .find((b) => b.kind === 'curve_move');
      return {
        kind: 'curve',
        path: buildCurvePath(curve?.vertices ?? []),
        radius: s.radius,
        isSurface: emitter.is_surface,
        isAvgGen: s.is_avg_gen ?? false,
        avgGenSeg: Math.max(1, s.avg_gen_seg ?? 0),
        isAvgGenSeq: s.is_avg_gen_seq ?? true,
      };
    }
    default:
      // Caller gates on shape; fallback to point keeps runtime safe.
      return { kind: 'point' };
  }
}

function findPivot(affectors: readonly KpController[]): SimConfig['pivot'] {
  let pivot: SimConfig['pivot'] = [0, 0, 0];
  for (const { body } of affectors) {
    if (body.kind === 'rot_axis' || body.kind === 'revol') pivot = body.pos;
    else if (body.kind === 'centri_move') pivot = body.center;
  }
  return pivot;
}

export function buildSimConfig(
  body: ParticleBody,
  atlasRows: number,
  atlasCols: number,
  affectors: readonly KpController[] = [],
): SimConfig {
  const e = body.emitter;
  return {
    quota: resolvePoolSize(body.quota, e.emission_rate, e.ttl),
    emitLimit: body.quota > 0 ? body.quota : undefined,
    emissionRate: e.emission_rate,
    ttl: e.ttl,
    angle: e.angle,
    speed: e.speed,
    parAcc: e.par_acc ?? 0,
    acc: e.acc,
    accDir: e.acc_dir,
    dragPow: e.is_drag && !e.is_bind ? e.drag_pow ?? 1 : undefined,
    pivot: findPivot(affectors),
    colorMin: e.color_min,
    colorMax: e.color_max,
    scaleMin: e.scale_min,
    scaleMax: e.scale_max,
    rotMin: e.rot_min ?? 0,
    rotMax: e.rot_max ?? 0,
    atlasRows,
    atlasCols,
    atlasFrames: atlasRows * atlasCols,
    initRandomTexture: !!body.init_random_texture,
    shape: buildShapeCfg(e),
    affectors,
    hasMotionAffector: hasMotionAffector(affectors),
  };
}
