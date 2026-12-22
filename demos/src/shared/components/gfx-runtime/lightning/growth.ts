import type { LightningBody } from './path';
import type { GfxElement } from '../../gfx/types';

export interface Growth {
  /** Points [first, end) of the bolt exist at `localMs`. */
  range(localMs: number): { first: number; end: number };
  /** Opacity of point `i`. */
  fade(i: number, localMs: number): number;
}

/**
 * A `lightning_ex` with `is_append` grows along its curve over the first
 * keypoint's time span, and its points may expire `verts_life` later. Mirrors
 * `A3DGFXLightningEx::TickAdd` / `TickList`. Null for bolts that are always
 * whole.
 */
export function createGrowth(
  body: LightningBody,
  kps: GfxElement['key_point_set'],
  pointCount: number,
): Growth | null {
  if (body.kind !== 'lightning_ex' || !(body.is_append ?? true)) return null;
  const life = body.verts_life ?? 1000;
  const expires = body.is_tail_disappear ?? true;
  // 0 for a missing or endless time span: the bolt never appears.
  const stepMs = Math.max(0, Math.floor((kps?.keypoints[0]?.time_span ?? 0) / pointCount));
  const bornMs = (i: number) => (i + 1) * stepMs;

  return {
    range(localMs) {
      if (stepMs === 0) return { first: 0, end: 0 };
      const count = (ms: number) => Math.min(pointCount, Math.max(0, Math.floor(ms / stepMs)));
      return { first: expires ? count(localMs - life) : 0, end: count(localMs) };
    },
    fade(i, localMs) {
      if (!body.is_tail_fadeout) return 1;
      return life > 0 ? Math.max(0, 1 - (localMs - bornMs(i)) / life) : 0;
    },
  };
}
