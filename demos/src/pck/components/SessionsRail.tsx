import { HistoryRail } from '@shared/components/HistoryRail';
import type { Session } from '../history/types';
import { SessionCard } from './SessionCard';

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
    <HistoryRail
      loading={loading}
      placeholder="Packages you open will show up here so you can pick up where you left off."
      onClear={handleClear}
    >
      {sessions.map((s) => (
        <SessionCard
          key={s.id}
          session={s}
          changed={changeCounts.get(s.id) ?? 0}
          onOpen={onOpen}
          onRemove={handleRemove}
        />
      ))}
    </HistoryRail>
  );
}
