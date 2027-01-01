import type { Session } from '../history/types';
import { SessionCard } from './SessionCard';
import styles from './SessionsRail.module.css';

interface SessionsRailProps {
  sessions: Session[];
  loading: boolean;
  /** Number of edited files by session id. */
  changeCounts: ReadonlyMap<string, number>;
  onOpen: (session: Session) => void;
  onRemove: (id: string) => void;
  onClearAll: () => void;
}

export function SessionsRail({
  sessions,
  loading,
  changeCounts,
  onOpen,
  onRemove,
  onClearAll,
}: SessionsRailProps) {
  function handleClear() {
    if (sessions.length === 0) return;
    const edited = changeCounts.size;
    const warning = edited > 0 ? ` Your edits in ${edited} of them will be lost.` : '';
    if (window.confirm(`Clear all ${sessions.length} sessions from history?${warning}`)) onClearAll();
  }

  function handleRemove(id: string) {
    // Undone edits are lost as well, though they do not count.
    if (changeCounts.has(id) && !window.confirm('Forget this session and lose your edits in it?')) {
      return;
    }
    onRemove(id);
  }

  return (
    <aside className={styles.rail} aria-label="Session history">
      <header className={styles.header}>
        <span className={styles.title}>History</span>
        {sessions.length > 0 && (
          <button
            type="button"
            className={styles.clearBtn}
            onClick={handleClear}
            title="Clear all history"
          >
            Clear
          </button>
        )}
      </header>

      <div className={styles.scrollArea}>
        {loading && <p className={styles.placeholder}>{'Loading\u2026'}</p>}

        {!loading && sessions.length === 0 && (
          <p className={styles.placeholder}>
            Packages you open will show up here so you can pick up where you left off.
          </p>
        )}

        {sessions.length > 0 && (
          <div className={styles.list}>
            {sessions.map((s) => (
              <SessionCard
                key={s.id}
                session={s}
                changed={changeCounts.get(s.id) ?? 0}
                onOpen={onOpen}
                onRemove={handleRemove}
              />
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
