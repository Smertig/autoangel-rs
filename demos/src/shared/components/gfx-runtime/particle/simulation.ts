// Core simulation types + per-frame tick. Kept framework-agnostic — the
// three.js-specific writeback into InstancedMesh happens in the hook.

import { spawnParticle } from './spawn';
import type { CurvePath } from '../../gfx/util/curve';
import { applyController, type ApplyContext, type CtrlState } from '../../gfx/util/controllers';
import type { KpController } from '../../gfx/util/gfxTypes';
import { argbChannels } from '../../gfx/util/argb';
import { rotate, type Quat } from '../../gfx/util/math';

export type ShapeCfg =
  | { kind: 'point' }
  | {
      kind: 'box';
      halfSize: [number, number, number];
      isSurface: boolean;
    }
  | {
      kind: 'ellipsoid';
      halfSize: [number, number, number];
      isSurface: boolean;
      isAvgGen: boolean;
      alphaSeg: number;
      betaSeg: number;
    }
  | {
      kind: 'cylinder';
      halfSize: [number, number, number];
      isSurface: boolean;
      isAvgGen: boolean;
      alphaSeg: number;
      betaSeg: number;
    }
  | {
      kind: 'curve';
      path: CurvePath;
      radius: number;
      isSurface: boolean;
      isAvgGen: boolean;
      avgGenSeg: number;
      isAvgGenSeq: boolean;
    };

export interface SimConfig {
  /** How many particles can be alive at once. */
  quota: number;
  /** How many particles the emitter releases in total; unlimited if absent. */
  emitLimit?: number;
  emissionRate: number;
  ttl: number;
  angle: number;
  speed: number;
  parAcc: number;
  acc: number;
  accDir: [number, number, number];
  /** Set if the emitter drags its particles along (`IsDrag`, world space
   *  only): the power of the pull's fall-off over their life. */
  dragPow: number | undefined;
  /** Pivot of the last affector that has one. */
  pivot: [number, number, number];
  colorMin: number; // u32 ARGB
  colorMax: number;
  scaleMin: number;
  scaleMax: number;
  rotMin: number;
  rotMax: number;
  atlasRows: number;
  atlasCols: number;
  atlasFrames: number;
  initRandomTexture: boolean;
  shape: ShapeCfg;
  /**
   * Particle-element affectors (`GfxElement.affectors`). Evaluated per frame
   * in reset-from-base style — mathematically equivalent to the engine's
   * in-place accumulation when at most one affector touches a given channel
   * (all shipped fixtures).
   */
  affectors: readonly KpController[];
  /** Precomputed: any `move`/`rot`/`centri_move`/`curve_move`/`rot_axis`/`revol` present.
   *  Skips position/rad2d seed+writeback when false. */
  hasMotionAffector: boolean;
}

const MOTION_KINDS: ReadonlySet<string> = new Set([
  'move', 'rot', 'centri_move', 'curve_move', 'rot_axis', 'revol',
]);

export function hasMotionAffector(affectors: readonly KpController[]): boolean {
  for (const a of affectors) {
    if (MOTION_KINDS.has(a.body.kind)) return true;
  }
  return false;
}

/** Where an emitter with `IsBind: 0` is. Its particles live in world space. */
export interface EmitterFrame {
  pos: [number, number, number];
  turn: Quat;
  /** Applies to the emission area only. */
  scale: number;
}

export interface ParticleInstance {
  px: number; py: number; pz: number;
  oldX: number; oldY: number; oldZ: number;  // position before the last tick
  dx: number; dy: number; dz: number;  // moveDir (unit)
  selfVel: number;
  velAlongAcc: number;
  r: number; g: number; b: number; a: number;  // 0..1 floats
  scale: number;
  rot: number;
  age: number;
  ttl: number;
  atlasFrame: number;
  /** How far the particle has moved from the affectors' point of view: their
   *  pivots move with it (engine `m_vAxisOff`). */
  axisOff: [number, number, number];
  /** The emitter's orientation and position at birth, in world space only. */
  turn?: Quat;
  origin?: [number, number, number];
  // Spawn-time baseline for affector evaluation. The affector loop resets
  // live channels to these before re-running the stack each frame, so the
  // N-frame integration result equals single-step `base + delta*age` for
  // velocity affectors and pure `sample(age)` for transition affectors.
  // `baseColor` is pre-packed 0xAARRGGBB to skip a per-frame repack.
  baseColor: number;
  baseScale: number;
}

export interface SimState {
  alive: ParticleInstance[];
  emissionAcc: number;
  /** Particles requested so far, counted against `emitLimit`. */
  emitted: number;
  /**
   * Indices whose per-instance "held" attributes (color / alpha / atlas)
   * changed this tick — because a particle was born or moved via
   * swap-remove. The hook writes these attributes only for dirty indices,
   * saving a per-frame rewrite of every alive particle at 60 Hz.
   */
  dirtyIndices: number[];
  /**
   * Opaque per-shape scratch slot (e.g. ellipsoid GenAverage march cursors).
   * Shape spawners own its concrete type; the sim core treats it as unknown.
   */
  shapeState: unknown;
  /** Emitter at the last tick, in world space only. */
  emitter?: EmitterFrame;
  /** Noise curves of the affectors, shared by all particles. */
  noises: ApplyContext['noises'];
}

export function createSimState(puffCount = 30): SimState {
  return {
    alive: [],
    emissionAcc: puffCount,
    emitted: 0,
    dirtyIndices: [],
    shapeState: null,
    noises: new Map(),
  };
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Engine pool-size resolution (A3DParticleSystemEx::Init + SetPoolSize):
 * pool = floor(ttl * rate) + 1, capped by `quota` when `quota > 0`, then
 * hard-clamped to the engine's global _max_quota = 750.
 */
export function resolvePoolSize(quota: number, rate: number, ttl: number): number {
  const natural = Math.floor(Math.max(0, ttl) * Math.max(0, rate)) + 1;
  const capped = quota === -1 || natural <= quota ? natural : quota;
  return Math.max(1, Math.min(750, capped));
}

/**
 * Advance the simulation by `dt` seconds:
 * 1. remove the particles that reach their TTL
 * 2. accumulate + spawn new particles up to `emitLimit` and `quota`
 * 3. age the particles and integrate motion (trapezoidal, matching engine ApplyMotion math)
 *
 * With `emitter` the particles are born at it and stay behind in world space.
 *
 * Returns the new alive count so callers can update readouts cheaply.
 */
export function tickSim(
  dt: number,
  state: SimState,
  cfg: SimConfig,
  rng: () => number,
  emitter?: EmitterFrame,
): number {
  state.dirtyIndices.length = 0;

  // Expire.
  for (let i = state.alive.length - 1; i >= 0; i--) {
    const { age, ttl } = state.alive[i];
    if (age + dt < ttl) continue;
    // Swap-remove — the particle that moves into slot `i` is a different
    // one than last frame, so its "held" attributes need rewriting.
    const last = state.alive.pop()!;
    if (i < state.alive.length) {
      state.alive[i] = last;
      state.dirtyIndices.push(i);
    }
  }

  // Emit. What the full pool can't take is lost.
  state.emissionAcc += dt * cfg.emissionRate;
  const due = Math.floor(state.emissionAcc);
  state.emissionAcc -= due;
  const requested = Math.min(due, (cfg.emitLimit ?? Infinity) - state.emitted);
  state.emitted += requested;
  for (let n = 0; n < requested && state.alive.length < cfg.quota; n++) {
    const p = spawnParticle(cfg, state, rng);
    if (emitter) release(p, cfg, emitter, state.emitter, (n + 1) / requested);
    state.dirtyIndices.push(state.alive.length);
    state.alive.push(p);
  }

  state.emitter = emitter;

  // Update.
  for (const p of state.alive) {
    p.oldX = p.px; p.oldY = p.py; p.oldZ = p.pz;
    p.age += dt;

    // Self-velocity along moveDir (trapezoidal integration).
    const selfVelEnd = p.selfVel + cfg.parAcc * dt;
    const selfDist = (p.selfVel + selfVelEnd) * 0.5 * dt;
    p.selfVel = selfVelEnd;

    // External acceleration along accDir (trapezoidal).
    const velAccEnd = p.velAlongAcc + cfg.acc * dt;
    const accDist = (p.velAlongAcc + velAccEnd) * 0.5 * dt;
    p.velAlongAcc = velAccEnd;

    const moveX = p.dx * selfDist + cfg.accDir[0] * accDist;
    const moveY = p.dy * selfDist + cfg.accDir[1] * accDist;
    const moveZ = p.dz * selfDist + cfg.accDir[2] * accDist;
    p.px += moveX; p.py += moveY; p.pz += moveZ;
    p.axisOff[0] += moveX; p.axisOff[1] += moveY; p.axisOff[2] += moveZ;
  }

  applyAffectors(state, cfg, dt);

  return state.alive.length;
}

/** Moves a newborn particle from the emitter's space to the world. Those of
 *  one tick spread along the emitter's way since `last`, `t` being 1 at its end.
 *  Mirrors the branches without `m_bBind` of the engine's emitters. */
function release(
  p: ParticleInstance,
  cfg: SimConfig,
  emitter: EmitterFrame,
  last: EmitterFrame | undefined,
  t: number,
): void {
  const { pos, turn, scale } = emitter;
  const from = last?.pos ?? pos;
  const origin = [0, 1, 2].map((k) => lerp(from[k], pos[k], t)) as EmitterFrame['pos'];
  const { shape } = cfg;
  // The engine doesn't turn the path of a curve emitter.
  const local: EmitterFrame['pos'] = [p.px, p.py, p.pz];
  const offset = shape.kind === 'curve' ? local : rotate(turn, local);
  p.px = origin[0] + offset[0] * scale;
  p.py = origin[1] + offset[1] * scale;
  p.pz = origin[2] + offset[2] * scale;
  // Nor the way of particles that fly inward from an ellipsoid's surface.
  const inward = shape.kind === 'ellipsoid' && shape.isSurface && !shape.isAvgGen;
  if (!inward) [p.dx, p.dy, p.dz] = rotate(turn, [p.dx, p.dy, p.dz]);
  const pivot = rotate(turn, cfg.pivot);
  p.axisOff = [0, 1, 2].map((k) => pos[k] + pivot[k] - cfg.pivot[k]) as EmitterFrame['pos'];
  p.turn = turn;
  p.origin = origin;
}

/** Where the particle is drawn: a dragging emitter pulls it along, less and
 *  less towards the end of its life. */
export function drawnPosition(
  p: ParticleInstance, state: SimState, cfg: SimConfig,
): [number, number, number] {
  const { emitter } = state;
  if (!emitter || !p.origin || cfg.dragPow === undefined) return [p.px, p.py, p.pz];
  const pull = 1 - Math.min(1, p.age / p.ttl) ** cfg.dragPow;
  return [
    p.px + pull * (emitter.pos[0] - p.origin[0]),
    p.py + pull * (emitter.pos[1] - p.origin[1]),
    p.pz + pull * (emitter.pos[2] - p.origin[2]),
  ];
}

const scratchCtrl: CtrlState = {
  color: 0,
  scale: 1,
  scaleNoise: 0,
  position: [0, 0, 0],
  rad2d: 0,
  axisOff: [0, 0, 0],
};
// Reused across every (particle, affector) pair — avoids per-call object
// literal allocation in the `applyController` hot path.
const scratchCtx: ApplyContext = { localMs: 0, dtMs: 0, spanMs: 0, noises: new Map() };

function applyAffectors(state: SimState, cfg: SimConfig, dtSec: number): void {
  const affectors = cfg.affectors;
  if (affectors.length === 0) return;

  // Every alive particle's held attributes change this tick — the affector
  // pass owns the dirty set, replacing the birth/swap-remove marks from
  // earlier in the tick so the mesh upload can iterate a single list.
  state.dirtyIndices.length = 0;

  const dtMs = dtSec * 1000;
  const motion = cfg.hasMotionAffector;
  scratchCtx.noises = state.noises;

  for (let i = 0; i < state.alive.length; i++) {
    const p = state.alive[i];
    const ageMs = p.age * 1000;

    // Color/scale reset to spawn baseline so affectors re-integrate from age=0.
    scratchCtrl.color = p.baseColor;
    scratchCtrl.scale = p.baseScale;
    scratchCtrl.scaleNoise = 0;
    if (motion) {
      // Seed position/rad2d from current — motion affectors ADD to sim-
      // integrated trajectory each frame.
      scratchCtrl.position[0] = p.px;
      scratchCtrl.position[1] = p.py;
      scratchCtrl.position[2] = p.pz;
      scratchCtrl.rad2d = p.rot;
      scratchCtrl.axisOff = p.axisOff; // updated in place
    }

    scratchCtx.localMs = ageMs;
    scratchCtx.dtMs = dtMs;
    for (let k = 0; k < affectors.length; k++) {
      applyController(affectors[k], scratchCtrl, scratchCtx);
    }

    const [r, g, b, a] = argbChannels(scratchCtrl.color);
    p.r = r; p.g = g; p.b = b; p.a = a;
    p.scale = scratchCtrl.scale + scratchCtrl.scaleNoise;
    if (motion) {
      p.px = scratchCtrl.position[0];
      p.py = scratchCtrl.position[1];
      p.pz = scratchCtrl.position[2];
      p.rot = scratchCtrl.rad2d;
    }

    state.dirtyIndices.push(i);
  }
}
