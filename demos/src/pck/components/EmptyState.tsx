import { HintAction } from '@shared/components/HintAction';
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
  isDemoLoading: boolean;
  onLoadDemo: () => void;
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
  isDemoLoading,
  onLoadDemo,
  onPatchClient,
  onOpenSession,
  onRemoveSession,
  onClearAll,
}: EmptyStateProps) {
  return (
    <div className={styles.layout}>
      <div className={styles.main}>
        <EmptyDropPanel onDrop={onDrop} />
        <HintAction
          question="No game files?"
          action={isDemoLoading ? 'Loading demo data…' : 'Load demo data'}
          disabled={isDemoLoading}
          onClick={onLoadDemo}
        />
        <HintAction question="Have a patch?" action="Apply it to the game folder" onClick={onPatchClient} />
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
