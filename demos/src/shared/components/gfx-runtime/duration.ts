import type { GfxElement } from '../../../types/autoangel';
import type { ElementBodyKind } from '../gfx/types';

export type DurationElement = Pick<GfxElement, 'body' | 'key_point_set' | 'warp' | 'type_id'>
  & Partial<Pick<GfxElement, 'is_dummy' | 'repeat_count' | 'repeat_delay'>>;
export type GfxLike = {
  elements: ReadonlyArray<GfxElement>;
  default_scale?: number;
  default_alpha?: number;
  play_speed?: number;
};
export type ResolveGfx = (gfxPath: string) => GfxLike | null;
export type IsRenderable = (kind: ElementBodyKind) => boolean;

export interface DurationContext {
  resolve: ResolveGfx;
  visiting: Set<string>;
  isRenderable: IsRenderable;
}

/** Real time that `gfxSec` of effect time take at `speed`. */
export function atSpeed(gfxSec: number, speed: number): number {
  return gfxSec > 0 ? gfxSec / speed : 0;
}

/** Number of passes over the keypoints: `repeat_count`, where -1 is endless. */
export function repeatPasses(repeatCount: number | undefined): number {
  return repeatCount === -1 ? Infinity : Math.max(1, repeatCount ?? 1);
}

/** Lifetime of an element's keypoints with all repeats, in seconds.
 *  `Infinity` if a keypoint is held forever (`time_span === -1`) or they
 *  repeat endlessly — the caller decides whether to treat it as a no-loop
 *  signal (tail prediction) or a never-finish signal (per-runtime
 *  timeSpanSec). */
export function keyPointsDurationSec(el: DurationElement): number {
  const kps = el.key_point_set;
  if (!kps) return 0;
  let pass = 0;
  for (const k of kps.keypoints) {
    if (k.time_span === -1) return Infinity;
    pass += k.time_span;
  }
  const passes = repeatPasses(el.repeat_count);
  if (passes === Infinity) return Infinity;
  return (kps.start_time + passes * pass + (passes - 1) * (el.repeat_delay ?? 0)) / 1000;
}
