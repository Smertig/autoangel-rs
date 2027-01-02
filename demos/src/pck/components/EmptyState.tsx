import { EmptyDropPanel } from './EmptyDropPanel';
import { SessionsRail } from './SessionsRail';
import type { Session } from '../history/types';
import type { PickedItem } from '@shared/hooks/useFileDrop';
import styles from './EmptyState.module.css';

interface EmptyStateProps {
  sessions: Session[];
  loading: boolean;
  /** Number of edited files by session id. */
  changeCounts: ReadonlyMap<string, number>;
  onDrop: (items: PickedItem[]) => void;
  onPatchClient: () => void;
  onOpenSession: (session: Session) => void;
  onRemoveSession: (id: string) => void;
  onClearAll: () => void;
}

export function EmptyState({
  sessions,
  loading,
  changeCounts,
  onDrop,
  onPatchClient,
  onOpenSession,
  onRemoveSession,
  onClearAll,
}: EmptyStateProps) {
  return (
    <div className={styles.layout}>
      <div className={styles.main}>
        <EmptyDropPanel onDrop={onDrop} />
        <p className={styles.patch}>
          Have a patch?{' '}
          <button type="button" onClick={onPatchClient}>Apply it to the game folder</button>
        </p>
      </div>
      <SessionsRail
        sessions={sessions}
        loading={loading}
        changeCounts={changeCounts}
        onOpen={onOpenSession}
        onRemove={onRemoveSession}
        onClearAll={onClearAll}
      />
    </div>
  );
}
