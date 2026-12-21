import { useEffect, useRef, useState } from 'react';
import { formatSize } from '@shared/util/files';
import type { ShareActivityEntry } from './session';
import type { ShareHostState } from './useShareHost';
import styles from './SharePanel.module.css';

export interface SharePanelProps {
  share: ShareHostState;
  canStart?: boolean;
  disabledHint?: string;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function describeActivity(entry: ShareActivityEntry): string {
  switch (entry.action) {
    case 'connected':
      return 'connected';
    case 'disconnected':
      return 'disconnected';
    case 'event_sent':
      return `sent ${entry.name ?? 'event'}`;
    case 'cancelled':
      return 'cancelled request';
    case 'request_error':
      return `${entry.name ?? 'request'} failed: ${entry.error ?? 'error'}`;
    case 'request': {
      const parts = [entry.target ?? entry.name ?? 'request'];
      if (entry.bytes !== undefined) parts.push(formatSize(entry.bytes));
      if (entry.durationMs !== undefined) parts.push(`${entry.durationMs}ms`);
      return parts.join(' · ');
    }
  }
}

export function SharePanel({ share, canStart = true, disabledHint }: SharePanelProps) {
  const [open, setOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const copyTimerRef = useRef<number | null>(null);

  const isActive = share.status === 'active' || share.status === 'starting';

  // Sync the native <dialog> top-layer modal with React state.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (confirmOpen) {
      if (!dialog.open) dialog.showModal();
      cancelBtnRef.current?.focus();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [confirmOpen]);

  useEffect(() => {
    if (!open && !confirmOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmOpen) setConfirmOpen(false);
        else setOpen(false);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (confirmOpen) return;
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open, confirmOpen]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    if (!share.shareUrl) return;
    try {
      await navigator.clipboard.writeText(share.shareUrl);
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API may be unavailable; user can select the input text directly.
    }
  };

  const handleConfirmStart = () => {
    setConfirmOpen(false);
    void share.start();
  };

  const toggleClass = [
    styles.toggle,
    open ? styles.open : '',
    isActive ? styles.active : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={styles.wrap} ref={wrapRef}>
      <button
        type="button"
        className={toggleClass}
        onClick={() => setOpen((v) => !v)}
        title="Share open archives via peer-to-peer link"
        aria-expanded={open}
        data-testid="share-toggle"
      >
        <svg
          viewBox="0 0 20 20"
          width="14"
          height="14"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="15" cy="4.5" r="2" />
          <circle cx="5" cy="10" r="2" />
          <circle cx="15" cy="15.5" r="2" />
          <path d="M6.8 9l6.4-3.5M6.8 11l6.4 3.5" />
        </svg>
        <span>Share</span>
        {isActive && share.guests.length > 0 && (
          <span className={styles.badge}>{share.guests.length}</span>
        )}
      </button>

      {open && (
        <div className={styles.popover} data-testid="share-popover">
          {!isActive && (
            <div className={styles.idleBody}>
              <p className={styles.desc}>
                Share open archives read-only via a direct WebRTC link.
              </p>
              {!canStart && disabledHint && (
                <p className={styles.hint}>{disabledHint}</p>
              )}
              {share.error && <p className={styles.error}>{share.error}</p>}
              <button
                type="button"
                className={styles.primaryBtn}
                disabled={!canStart}
                onClick={() => setConfirmOpen(true)}
                data-testid="share-start"
              >
                Start sharing…
              </button>
            </div>
          )}

          {isActive && (
            <div className={styles.activeBody}>
              <div className={styles.statusRow}>
                <span className={styles.liveDot} data-starting={share.status === 'starting' || undefined} />
                <span className={styles.statusText}>
                  {share.status === 'starting'
                    ? 'Connecting to signaling…'
                    : `Live · ${share.guests.length} ${share.guests.length === 1 ? 'guest' : 'guests'}`}
                </span>
                <button type="button" className={styles.stopBtn} onClick={share.stop}>
                  Stop
                </button>
              </div>

              {share.shareUrl && (
                <div className={styles.linkRow}>
                  <input
                    type="text"
                    readOnly
                    value={share.shareUrl}
                    className={styles.linkInput}
                    aria-label="Share invite link"
                    onFocus={(e) => e.currentTarget.select()}
                  />
                  <button type="button" className={styles.btn} onClick={() => void handleCopy()}>
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              )}

              {share.error && <p className={styles.error}>{share.error}</p>}

              {share.guests.length > 0 && (
                <div className={styles.section}>
                  <div className={styles.sectionTitle}>Connected</div>
                  <div className={styles.guestList}>
                    {share.guests.map((g) => (
                      <div key={g.id} className={styles.guestRow}>
                        <span className={styles.guestName}>{g.label}</span>
                        <span className={styles.guestStats}>
                          {g.requestCount} req · {formatSize(g.bytesSent)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className={styles.section}>
                <div className={styles.logHeader}>
                  <button
                    type="button"
                    className={styles.logToggle}
                    onClick={() => setLogOpen((v) => !v)}
                    aria-expanded={logOpen}
                  >
                    {logOpen ? '▾' : '▸'} Activity log ({share.activity.length})
                  </button>
                  {share.activity.length > 0 && (
                    <button type="button" className={styles.linkBtn} onClick={share.clearActivity}>
                      Clear
                    </button>
                  )}
                </div>
                {logOpen && (
                  <div className={styles.logList} data-testid="share-activity-log">
                    {share.activity.length === 0 ? (
                      <div className={styles.logEmpty}>No activity yet.</div>
                    ) : (
                      share.activity.map((entry) => (
                        <div
                          key={entry.id}
                          className={styles.logRow}
                          data-action={entry.action}
                        >
                          <span className={styles.logTime}>{formatTime(entry.at)}</span>
                          <span className={styles.logGuest}>{entry.guestLabel}</span>
                          <span className={styles.logMsg}>{describeActivity(entry)}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <dialog
        ref={dialogRef}
        className={styles.modal}
        aria-labelledby="share-warning-title"
        data-testid="share-warning-modal"
        onCancel={(e) => {
          e.preventDefault();
          setConfirmOpen(false);
        }}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) setConfirmOpen(false);
        }}
      >
        <div className={styles.modalBody}>
          <h2 id="share-warning-title" className={styles.modalTitle}>
            Start peer-to-peer sharing?
          </h2>
          <ul className={styles.warningList}>
            <li>
              Anyone with the invite link can read and save all files from currently open
              archives — as well as any archives you open while sharing is active
              (read-only) — until you stop sharing or close this tab.
            </li>
            <li>
              Direct WebRTC connections expose your IP address and the guest&apos;s IP
              address to each other.
            </li>
            <li>
              The invite code is coordinated via the public PeerJS signaling server.
              Strict NATs or mobile networks may fail without a TURN server.
            </li>
          </ul>
          <div className={styles.modalActions}>
            <button
              ref={cancelBtnRef}
              type="button"
              className={styles.btn}
              onClick={() => setConfirmOpen(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className={styles.primaryBtn}
              onClick={handleConfirmStart}
              data-testid="share-confirm-start"
            >
              Start sharing
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
