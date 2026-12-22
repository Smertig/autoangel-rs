import type { Object3D } from 'three';
import { applyController, type CtrlState } from '../gfx/util/controllers';
import { argbLerp } from '../gfx/util/argb';
import { applyKeypointTransform, type Sample } from '../gfx/util/keypointApply';
import { lerp } from '../gfx/util/math';
import type { Noise } from '../gfx/util/noise';
import { repeatPasses } from './duration';
import type { GfxElement } from '../../../types/autoangel';
import type { KeyPoint, KpController } from '../gfx/util/gfxTypes';

export interface KeypointAnimator {
  /** Advance to absolute elapsedMs (since runtime spawn), apply transform to
   *  `target`, return the sample so callers can inspect the color channel.
   *  Hides `target` while the element isn't active: between repeats and after
   *  the last one. The sample is reused by the next call. */
  tickTo(elapsedMs: number, target: Object3D): Sample;
  /** How many times the keypoints have started over. */
  pass(): number;
  /** Time since the current pass began. */
  passMs(): number;
  /** All repeats are over. */
  finished(): boolean;
}

/** `KeyPoint.interpolate_mode`. */
const INTERP_NONE = 0;
const INTERP_ALL = 1; // 2 is the same without the direction

/**
 * Port of `A3DGFXKeyPointSet::TickAnimation`. Each keypoint lasts its own
 * `time_span`. Without interpolation only the first one's values count: from
 * there the controllers of each keypoint in turn change them.
 *
 * `start_time` isn't handled here: time runs from the element's start.
 */
export function createKeypointAnimator(
  element: Pick<GfxElement, 'key_point_set' | 'repeat_count' | 'repeat_delay'>,
): KeypointAnimator | null {
  const kps = element.key_point_set?.keypoints;
  if (!kps?.length) return null;
  const passes = repeatPasses(element.repeat_count);

  let lastMs = 0;
  let pass = 0;
  let delayLeft = 0;
  /** Time since the start of the current pass. */
  let passMs = 0;
  /** Current keypoint, -1 while inactive, and the time spent in it. */
  let active = -1;
  let localMs = 0;
  /** Color and scale when the current keypoint began: controllers compute
   *  these from the start instead of adding up rounded steps. */
  let baseColor = 0;
  let baseScale = 1;
  let noises = new Map<KpController, Noise>();
  const state: CtrlState & Sample = {
    color: 0, scale: 1, scaleNoise: 0, position: [0, 0, 0], rad2d: 0, direction: [0, 0, 0, 1],
    axisOff: [0, 0, 0],
  };
  const sample: Sample = { ...state };

  const reset = () => {
    const first = kps[0];
    state.color = baseColor = first.color;
    state.scale = baseScale = first.scale;
    state.position = [...first.position];
    state.rad2d = first.rad_2d;
    state.direction = [...first.direction];
    state.axisOff = [0, 0, 0];
    state.scaleNoise = 0;
    noises = new Map();
    active = -1;
    localMs = 0;
    passMs = 0;
  };
  reset();

  /** Run the controllers of `kp` from `localMs` to `toMs`. */
  const process = (kp: KeyPoint, toMs: number) => {
    state.color = baseColor;
    state.scale = baseScale;
    const frame = { localMs: toMs, dtMs: toMs - localMs, noises };
    for (const ctrl of kp.controllers) applyController(ctrl, state, frame);
    localMs = toMs;
  };

  const enter = (index: number) => {
    active = index;
    localMs = 0;
    baseColor = state.color;
    baseScale = state.scale;
  };

  const interpolate = (from: KeyPoint, to: KeyPoint, t: number) => {
    state.color = argbLerp(from.color, to.color, t);
    state.scale = lerp(from.scale, to.scale, t);
    for (let k = 0; k < 3; k++) state.position[k] = lerp(from.position[k], to.position[k], t);
    state.rad2d = lerp(from.rad_2d, to.rad_2d, t);
    if (from.interpolate_mode === INTERP_ALL) {
      state.direction = slerp(from.direction, to.direction, t);
    }
  };

  const advance = (dtMs: number): void => {
    if (pass >= passes) return;
    if (delayLeft > 0) {
      if (dtMs < delayLeft) { delayLeft -= dtMs; return; }
      dtMs -= delayLeft;
      delayLeft = 0;
    }
    passMs += dtMs;

    let index = 0;
    let inKeypoint = passMs;
    while (index < kps.length) {
      const span = kps[index].time_span;
      if (span === -1 || inKeypoint < span) break;
      inKeypoint -= span;
      index++;
    }
    if (index === kps.length) {
      const total = passMs - inKeypoint;
      reset();
      pass++;
      delayLeft = element.repeat_delay;
      if (total > 0) advance(inKeypoint % total);
      return;
    }

    const kp = kps[index];
    if (kp.interpolate_mode === INTERP_NONE) {
      // Finish the keypoints passed since the last frame.
      if (active < 0) enter(0);
      while (active < index) {
        process(kps[active], kps[active].time_span);
        enter(active + 1);
      }
      process(kp, inKeypoint);
    } else {
      const next = kps[index + 1];
      interpolate(kp, next ?? kp, next ? inKeypoint / kp.time_span : 0);
      enter(index);
      localMs = inKeypoint;
    }
  };

  return {
    tickTo(elapsedMs, target) {
      advance(elapsedMs - lastMs);
      lastMs = elapsedMs;
      target.visible = active >= 0;
      const { color, scale, scaleNoise, position, direction, rad2d } = state;
      Object.assign(sample, { color, scale: scale + scaleNoise, position, direction, rad2d });
      applyKeypointTransform(sample, target);
      return sample;
    },
    pass: () => pass,
    passMs: () => passMs,
    finished: () => pass >= passes,
  };
}

type Quat = [number, number, number, number];

function slerp(a: Readonly<Quat>, b: Readonly<Quat>, t: number): Quat {
  let cos = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const sign = cos < 0 ? -1 : 1;
  cos *= sign;
  let ka = 1 - t, kb = t;
  if (cos < 0.9995) {
    const angle = Math.acos(cos);
    ka = Math.sin(ka * angle) / Math.sin(angle);
    kb = Math.sin(kb * angle) / Math.sin(angle);
  }
  kb *= sign;
  return [0, 1, 2, 3].map((i) => a[i] * ka + b[i] * kb) as Quat;
}
