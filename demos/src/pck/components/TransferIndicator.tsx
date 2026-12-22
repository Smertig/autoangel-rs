import { useLayoutEffect, useRef, useState } from 'react';
import { useNow } from '@shared/hooks/useNow';
import { formatSize } from '@shared/util/files';
import type { Transfer, TransferState } from '../share/transfers';
import styles from './TransferIndicator.module.css';

/** Kept in step with the popover's `max-width`. */
const VIEWPORT_MARGIN = 12;

function formatMs(ms: number): string {
  return ms < 1000 ? `${Math.max(0, Math.round(ms))}ms` : `${(ms / 1000).toFixed(1)}s`;
}

function activeProgress(t: Transfer, now: number): string {
  const elapsed = formatMs(now - t.startedAt);
  if (t.size === null) {
    return t.received > 0 ? `${formatSize(t.received)} · ${elapsed}` : `waiting for host… · ${elapsed}`;
  }
  const pct = t.size > 0 ? Math.min(100, Math.floor((t.received / t.size) * 100)) : 100;
  return `${formatSize(t.received)} / ${formatSize(t.size)} · ${pct}% · ${elapsed}`;
}

/** `package:dir/name` with the directory dimmed; it is also the first part to be trimmed. */
function TransferPath({ label }: { label: string }) {
  const nameStart = Math.max(label.lastIndexOf('/'), label.lastIndexOf('\\'), label.indexOf(':')) + 1;
  return (
    <span className={styles.path} title={label}>
      <span className={styles.dir}>{label.slice(0, nameStart)}</span>
      <span className={styles.name}>{label.slice(nameStart)}</span>
    </span>
  );
}

/** Guest download status in the header; hover or tap lists running and recent files. */
export function TransferIndicator({ transfers }: { transfers: TransferState }) {
  const [open, setOpen] = useState(false);
  const { active, recent, totalFiles, totalBytes } = transfers;
  const now = useNow(active.length > 0);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Shift the popover left just enough to fit the window. Runs on every render because
  // the toggle moves as its label changes.
  useLayoutEffect(() => {
    const el = popoverRef.current;
    if (!el) return;
    const wrapLeft = el.parentElement!.getBoundingClientRect().left;
    const maxLeft = document.documentElement.clientWidth - VIEWPORT_MARGIN - el.offsetWidth;
    el.style.left = `${Math.min(0, maxLeft - wrapLeft)}px`;
  });

  if (active.length === 0 && recent.length === 0) return null;

  return (
    <div
      className={styles.wrap}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        data-testid="transfer-indicator"
      >
        {active.length > 0 && <span className={styles.spinner} aria-hidden />}
        {active.length > 0 && <span>{active.length} loading ·</span>}
        <span>{formatSize(totalBytes)} received</span>
      </button>

      {open && (
        <div ref={popoverRef} className={styles.popover}>
          <div className={styles.list} data-testid="transfer-popover">
            {active.length > 0 && (
              <>
                <div className={styles.title}>Loading ({active.length})</div>
                {active.map((t) => (
                  <div key={t.id} className={styles.row}>
                    <span className={styles.spinner} aria-hidden />
                    <TransferPath label={t.label} />
                    <span className={styles.meta}>{activeProgress(t, now)}</span>
                  </div>
                ))}
              </>
            )}
            {recent.length > 0 && (
              <>
                <div className={styles.title}>Recent</div>
                {recent.map((t) => (
                  <div key={t.id} className={styles.row} data-error={t.error ? true : undefined}>
                    <span className={styles.mark} aria-hidden>
                      {t.error ? '✕' : '✓'}
                    </span>
                    <TransferPath label={t.label} />
                    <span className={styles.meta}>
                      {t.error ??
                        `${formatSize(t.received)} · ${formatMs((t.finishedAt ?? t.startedAt) - t.startedAt)}`}
                    </span>
                  </div>
                ))}
              </>
            )}
            <div className={styles.foot}>
              Total: {totalFiles} {totalFiles === 1 ? 'file' : 'files'} · {formatSize(totalBytes)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
