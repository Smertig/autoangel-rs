import { HistoryCard } from '@shared/components/HistoryCard';
import { HistoryRail } from '@shared/components/HistoryRail';
import type { Session } from '../history/store';
import type { SessionsApi } from '../history/useSessions';
import type { LoadProgress } from '../worker-protocol';
import { isReadByPage } from './Gallery';
import { LoadingRelief } from './LoadingRelief';
import styles from './StartPage.module.css';

interface StartPageProps {
  /** The map in the address, which will open with the folder. */
  addressMap?: string;
  /** Null if the browser does not let pages remember folders. */
  history: SessionsApi | null;
  reading: LoadProgress | null;
  error: string | null;
  onChooseFolder: () => void;
  /** Choose a folder that the page may not read itself; absent if there is no other way. */
  onChooseByInput?: () => void;
  /** Open the last session at the map in the address, if any. */
  onResume: (session: Session) => void;
  /** Open a session where it was left. */
  onOpenSession: (session: Session) => void;
  /** Absent if no maps are open. */
  onBack?: () => void;
}

export function StartPage({
  addressMap, history, reading, error, onChooseFolder, onChooseByInput, onResume, onOpenSession, onBack,
}: StartPageProps) {
  const last = onBack ? null : history?.last;
  const isBusy = isReadByPage(reading);

  function rename(session: Session) {
    const name = window.prompt('Name of this session', session.name);
    if (name !== null) history!.rename(session, name);
  }

  function clear() {
    const count = history!.sessions.length;
    if (window.confirm(`Clear all ${count} sessions from history? Your edits of maps are kept.`)) history!.clear();
  }

  return (
    <div className={styles.layout}>
      <main className={styles.main}>
        <h1>World atlas</h1>
        {last ? (
          <>
            <button className={styles.primary} onClick={() => onResume(last)} disabled={reading !== null}>
              Resume {addressMap ?? last.location?.map ?? last.name}
            </button>
            {!isBusy && <button className={styles.link} onClick={onChooseFolder}>Open another folder</button>}
          </>
        ) : (
          <button className={styles.primary} onClick={onChooseFolder} disabled={isBusy}>
            Open client or element folder{addressMap && ` to resume ${addressMap}`}
          </button>
        )}
        {reading && <LoadingRelief progress={reading} showPercent={false} />}
        <p>
          Choose the whole client, such as <code>Perfect World</code>, or only <code>element</code> inside it.
          <br />
          Files stay on this device.
        </p>
        {onChooseByInput && !reading && (
          <button className={styles.link} onClick={onChooseByInput}>Folder doesn’t open?</button>
        )}
        {onBack && <button className={styles.link} onClick={onBack}>Back to maps</button>}
        {error && <p className={styles.error} role="alert">{error}</p>}
      </main>
      {history && (
        <HistoryRail
          loading={history.loading}
          placeholder="Folders you open will show up here so you can return to their maps."
          onClear={clear}
        >
          {history.sessions.map((session) => (
            <HistoryCard
              key={session.id}
              title={session.name}
              tooltip={`Open ${session.location ? `${session.location.map} of ` : ''}${session.name}`}
              summary={[session.location?.map, `${session.maps} ${session.maps === 1 ? 'map' : 'maps'}`]
                .filter(Boolean).join(' · ')}
              lastUsedAt={session.lastUsedAt}
              // The folder that is being read would replace this one later.
              onOpen={() => { if (!reading) onOpenSession(session); }}
              onRename={() => rename(session)}
              onRemove={() => history.remove(session.id)}
            />
          ))}
        </HistoryRail>
      )}
    </div>
  );
}
