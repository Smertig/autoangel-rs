import { memo } from 'react';
import { HistoryCard } from '@shared/components/HistoryCard';
import { formatSize } from '@shared/util/files';
import { countLabel } from '@shared/edits/EditToggle';
import type { Session } from '../history/types';
import styles from './SessionCard.module.css';

interface SessionCardProps {
  session: Session;
  /** Number of edited files. */
  changed: number;
  onOpen: (session: Session) => void;
  onRemove: (id: string) => void;
}

function totalSize(session: Session): number {
  let n = 0;
  for (const f of session.files) n += f.pckSize;
  return n;
}

function exploredHint(session: Session): string {
  const opens = session.openCount;
  const clicks = session.exploredCount;
  const opensWord = opens === 1 ? 'open' : 'opens';
  if (clicks === 0) return `${opens} ${opensWord}, no clicks yet`;
  const clicksWord = clicks === 1 ? 'click' : 'clicks';
  const base = `${clicks} file ${clicksWord} across ${opens} ${opensWord}`;
  const top = session.recentEntries?.slice(0, 5) ?? [];
  if (top.length === 0) return base;
  return `${base}\n\nRecent:\n${top.map((e) => `\u2022 ${e.path}`).join('\n')}`;
}

export const SessionCard = memo(function SessionCard({
  session, changed, onOpen, onRemove,
}: SessionCardProps) {
  const count = session.files.length;
  const packages = `${count} ${count === 1 ? 'package' : 'packages'}`;
  const namesLine = session.files.map((f) => f.pckName).join(' \u00b7 ');

  return (
    <HistoryCard
      title={namesLine}
      tooltip={`Reopen ${count === 1 ? namesLine : packages} (${formatSize(totalSize(session))})`}
      summary={packages}
      lastUsedAt={session.lastUsedAt}
      note={changed > 0 && <span className={styles.changed}>{` \u00b7 \u270e ${countLabel(changed)}`}</span>}
      aside={
        <span className={styles.explored} title={exploredHint(session)}>
          <svg width="11" height="11" viewBox="0 0 16 16" aria-hidden="true">
            {/* arrow up-right */}
            <path
              fill="currentColor"
              d="M5 3h7v7h-2V6.41L4.7 11.71 3.29 10.3 8.59 5H5z"
            />
          </svg>
          <span>{session.exploredCount}</span>
        </span>
      }
      onOpen={() => onOpen(session)}
      onRemove={() => onRemove(session.id)}
    />
  );
});
