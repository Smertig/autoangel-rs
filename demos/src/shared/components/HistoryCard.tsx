import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { relativeTime } from '@shared/util/time';
import styles from './HistoryCard.module.css';

interface HistoryCardProps {
  title: string;
  tooltip: string;
  /** Under the title, before the time. */
  summary: string;
  lastUsedAt: number;
  /** After the time. */
  note?: ReactNode;
  /** At the right of the second line. */
  aside?: ReactNode;
  onOpen: () => void;
  onRemove: () => void;
}

/** A session in `HistoryRail`. */
export function HistoryCard({
  title, tooltip, summary, lastUsedAt, note, aside, onOpen, onRemove,
}: HistoryCardProps) {
  function handleRemove(e: MouseEvent) {
    e.stopPropagation();
    onRemove();
  }

  function handleKey(e: KeyboardEvent<HTMLDivElement>) {
    // The buttons inside have keys of their own.
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpen();
    }
  }

  return (
    <div
      role="button"
      tabIndex={0}
      className={styles.card}
      onClick={onOpen}
      onKeyDown={handleKey}
      title={tooltip}
      data-testid="session-card"
    >
      <div className={styles.titleRow}>
        <span className={styles.title}>{title}</span>
        <button
          type="button"
          className={styles.remove}
          onClick={handleRemove}
          title="Forget this session"
          aria-label="Forget session"
        >
          {'\u00d7'}
        </button>
      </div>
      <div className={styles.metaRow}>
        <span className={styles.meta}>
          {summary}
          {' \u00b7 '}
          <span title={new Date(lastUsedAt).toLocaleString()}>{relativeTime(lastUsedAt, Date.now())}</span>
          {note}
        </span>
        {aside}
      </div>
    </div>
  );
}
