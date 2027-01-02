import { formatSize } from '@shared/util/files';
import type { LoadProgress } from '../worker-protocol';
import styles from './LoadingRelief.module.css';

/** Contour lines of a hill, from the foot to the top. */
const CONTOURS = [
  'M10 62C6 38 26 12 52 10s42 14 40 40-18 42-44 42S14 84 10 62Z',
  'M20 60c-3-18 12-38 32-40s32 12 30 31-14 31-33 31-26-6-29-22Z',
  'M30 57c-2-12 8-26 22-27s22 9 20 21-9 21-22 21-18-5-20-15Z',
  'M40 54c-1-7 5-14 13-14s11 5 10 11-5 11-12 11-10-3-11-8Z',
];

interface LoadingReliefProps {
  /** Null until loading starts. */
  progress: LoadProgress | null;
  /** Off when the step itself tells how much is done. */
  showPercent?: boolean;
}

/** A hill drawing itself line by line while a map loads. */
export function LoadingRelief({ progress, showPercent = true }: LoadingReliefProps) {
  const fraction = progress?.fraction ?? null;
  const percent = fraction === null ? null : Math.round(fraction * 100);
  return (
    <div
      className={styles.loading}
      role="progressbar"
      aria-label={progress?.step ?? 'Loading the map'}
      aria-valuenow={percent ?? undefined}
    >
      <svg viewBox="0 0 100 100" aria-hidden>
        {CONTOURS.map((d, i) => (
          <path key={d} d={d} pathLength={1} style={{ animationDelay: `${i * 0.22}s` }} />
        ))}
      </svg>
      <span>{progress?.step}</span>
      <span>
        {[
          showPercent && percent !== null && `${percent}%`,
          progress && progress.bytes > 0 && formatSize(progress.bytes),
        ].filter(Boolean).join(' · ')}
      </span>
    </div>
  );
}
