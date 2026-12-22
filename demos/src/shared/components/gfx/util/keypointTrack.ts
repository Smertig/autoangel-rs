import { HANDLED_CTRL_KINDS } from './controllers';
import type { KeyPointSet, KpCtrlKind } from './gfxTypes';

/** Facts about a KeyPointSet the field panels show. */
export interface TrackSummary {
  readonly count: number;
  readonly startTimeMs: number;
  /** Length of one pass, or null if a keypoint is held forever. */
  readonly passMs: number | null;
  readonly unhandledKinds: ReadonlySet<KpCtrlKind>;
}

export function summarizeTrack(kps: KeyPointSet | undefined): TrackSummary {
  const keypoints = kps?.keypoints ?? [];
  const unhandledKinds = new Set<KpCtrlKind>();
  let passMs: number | null = 0;
  for (const kp of keypoints) {
    passMs = kp.time_span === -1 || passMs === null ? null : passMs + kp.time_span;
    for (const { body } of kp.controllers) {
      if (!HANDLED_CTRL_KINDS.has(body.kind as never)) unhandledKinds.add(body.kind);
    }
  }
  return { count: keypoints.length, startTimeMs: kps?.start_time ?? 0, passMs, unhandledKinds };
}
