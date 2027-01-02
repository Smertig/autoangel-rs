import type { ReactNode } from 'react';
import styles from './HistoryRail.module.css';

interface HistoryRailProps {
  loading: boolean;
  /** Shown while there is no history. */
  placeholder: string;
  onClear: () => void;
  /** Cards, the most recent first. */
  children: ReactNode[];
}

/** What the user opened earlier, at the side of a start page. */
export function HistoryRail({ loading, placeholder, onClear, children }: HistoryRailProps) {
  const isEmpty = children.length === 0;
  return (
    <aside className={styles.rail} aria-label="Session history">
      <header className={styles.header}>
        <span className={styles.title}>History</span>
        {!isEmpty && (
          <button type="button" className={styles.clearBtn} onClick={onClear} title="Clear all history">
            Clear
          </button>
        )}
      </header>

      <div className={styles.scrollArea}>
        {loading && <p className={styles.placeholder}>{'Loading\u2026'}</p>}
        {!loading && isEmpty && <p className={styles.placeholder}>{placeholder}</p>}
        {!isEmpty && <div className={styles.list}>{children}</div>}
      </div>
    </aside>
  );
}
