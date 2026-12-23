import { EMIT_AXIS, sampleConeDirection } from './cone';
import { buildBirth } from './index';
import { cross, normalizeInPlace } from '../../../gfx/util/math';
import { combine, samplePath, type Vec3 } from '../../../gfx/util/curve';
import { lerp, type ParticleInstance, type SimConfig, type SimState } from '../simulation';

type CurveShape = Extract<SimConfig['shape'], { kind: 'curve' }>;

/** Random unit vector perpendicular to `dir` (engine `CalcVertVec` + rotation). */
export function samplePerpendicular(dir: Vec3, rng: () => number): Vec3 {
  const side = Math.abs(dir[1]) > 0.999 ? cross(dir, [1, 0, 0]) : cross([0, 1, 0], dir);
  normalizeInPlace(side);
  const angle = rng() * Math.PI * 2;
  return combine(side, Math.cos(angle), cross(dir, side), Math.sin(angle));
}

interface CurveState { step: number; }

/** Ratio for the next particle; mirrors `genNextStep` for even generation. */
function nextRatio(shape: CurveShape, state: SimState, rng: () => number): number {
  if (!shape.isAvgGen) return rng();
  const s = (state.shapeState ??= { step: 0 }) as CurveState;
  const ratio = s.step;
  const next = shape.isAvgGenSeq
    ? ratio + 1 / shape.avgGenSeg
    : Math.floor(rng() * shape.avgGenSeg) / shape.avgGenSeg;
  // Tolerance: the engine's floats still land on the curve's end point.
  s.step = next > 1 + 1e-6 ? 0 : next;
  return ratio;
}

/** Mirrors A3DCurveEmitter::InitParticle for a bound emitter. */
export function spawnCurve(
  cfg: SimConfig,
  state: SimState,
  rng: () => number,
): ParticleInstance {
  if (cfg.shape.kind !== 'curve') {
    throw new Error('spawnCurve called with non-curve config');
  }
  const shape = cfg.shape;
  let pos: Vec3 = [0, 0, 0];
  if (shape.path.points.length > 0) {
    const sample = samplePath(shape.path, nextRatio(shape, state, rng));
    pos = sample.pos;
    if (shape.radius > 1e-3) {
      const radius = shape.isSurface ? shape.radius : lerp(0, shape.radius, rng());
      pos = combine(pos, 1, samplePerpendicular(sample.dir, rng), radius);
    }
  }
  const [dx, dy, dz] = sampleConeDirection(EMIT_AXIS, cfg.angle, rng);
  return {
    px: pos[0], py: pos[1], pz: pos[2],
    dx, dy, dz,
    ...buildBirth(cfg, rng),
  };
}
