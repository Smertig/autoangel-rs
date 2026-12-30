import { useEffect, useRef, useState } from 'react';
import { ToastStack, useToasts } from '@shared/components/Toasts';
import { useNow } from '@shared/hooks/useNow';
import { formatSize } from '@shared/util/files';
import { relativeTime } from '@shared/util/time';
import type { ShareActivityEntry } from './relay';
import type { ShareHostState } from './useShareHost';
import styles from './SharePanel.module.css';

export interface SharePanelProps {
  share: ShareHostState;
  /** What the page shares, for its texts. */
  what?: string;
  canStart?: boolean;
  disabledHint?: string;
  /** Names of what is currently shared (e.g. open packages), listed in the popover. */
  sharedItems?: string[];
  sharedItemsTitle?: string;
}

function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

/** A log row's subject and, for requests, its size/time or error shown at the end. */
function describeActivity(entry: ShareActivityEntry): { text: string; meta?: string } {
  switch (entry.action) {
    case 'manifest_changed':
      return { text: 'notified guests of changes' };
    case 'cancelled':
      return { text: 'cancelled request' };
    case 'guest_joined':
      return { text: 'connected' };
    case 'guest_left':
      return { text: 'disconnected' };
    case 'request_error':
      return {
        text: entry.target ?? entry.op ?? 'request',
        meta: `failed: ${entry.error ?? 'error'}`,
      };
    case 'request': {
      const meta = [];
      if (entry.bytes !== undefined) meta.push(formatSize(entry.bytes));
      if (entry.durationMs !== undefined) meta.push(`${entry.durationMs}ms`);
      return { text: entry.target ?? entry.op ?? 'request', meta: meta.join(' · ') || undefined };
    }
  }
}

function statusText(share: ShareHostState, now: number): string {
  switch (share.status) {
    case 'starting':
      return 'Connecting to relay…';
    case 'reconnecting': {
      const r = share.reconnect;
      if (!r) return 'Reconnecting…';
      if (r.nextAt === null) return `Reconnecting… (attempt ${r.attempt})`;
      const secs = Math.max(0, Math.ceil((r.nextAt - now) / 1000));
      return `Reconnecting… (attempt ${r.attempt}, next in ${secs}s)`;
    }
    default: {
      const n = share.guests?.length;
      if (n === undefined) return 'Live · sharing read-only';
      return `Live · ${n} ${n === 1 ? 'guest' : 'guests'} connected`;
    }
  }
}

/** Connection state, or how long ago the last request was. */
function shortStatus(share: ShareHostState, now: number): string {
  if (share.status === 'starting') return 'connecting…';
  if (share.status === 'reconnecting') return 'reconnecting…';
  const lastRequestAt = share.stats?.lastRequestAt ?? null;
  if (lastRequestAt === null) return 'no requests yet';
  const secs = Math.floor((now - lastRequestAt) / 1000);
  return secs >= 5 && secs < 60 ? `${secs}s ago` : relativeTime(lastRequestAt, now);
}

/** Name and label, e.g. `Claude Code (Guest A)`: the name is whatever the guest typed. */
function fullGuestLabel(share: ShareHostState, id: string): string {
  const label = share.guestLabels[id] ?? 'Guest';
  const name = share.guestNames.get(id);
  return name ? `${name} (${label})` : label;
}

/** A name is enough on its own if no other guest has it and it does not pass for a label. */
function isDistinctName(share: ShareHostState, name: string): boolean {
  return (
    !/^guest\b/i.test(name) &&
    [...share.guestNames.values()].filter((n) => n === name).length === 1
  );
}

function GuestIdentity({
  share,
  id,
  short = false,
}: {
  share: ShareHostState;
  id: string;
  /** Leave the label out when the name is enough. */
  short?: boolean;
}) {
  const name = share.guestNames.get(id);
  return (
    <span className={styles.guest} title={fullGuestLabel(share, id)}>
      {name && <bdi>{name}</bdi>}
      {!(short && name && isDistinctName(share, name)) && <span>{share.guestLabels[id]}</span>}
    </span>
  );
}

function GuestRow({ share, id }: { share: ShareHostState; id: string }) {
  const { requests, bytesSent } = share.stats?.byGuest.get(id) ?? { requests: 0, bytesSent: 0 };
  return (
    <div className={styles.guestRow}>
      <GuestIdentity share={share} id={id} />
      <span className={styles.guestStats}>
        {requests} {requests === 1 ? 'request' : 'requests'} · {formatSize(bytesSent)}
      </span>
    </div>
  );
}

function LogMessage({ entry }: { entry: ShareActivityEntry }) {
  const { text, meta } = describeActivity(entry);
  return (
    <>
      <span
        className={styles.logMsg}
        data-path={meta !== undefined || undefined}
        title={meta ? `${text} · ${meta}` : text}
      >
        <bdi>{text}</bdi>
      </span>
      {meta && <span className={styles.logMeta}>{meta}</span>}
    </>
  );
}

export function SharePanel({
  share,
  what = 'archives',
  canStart = true,
  disabledHint,
  sharedItems,
  sharedItemsTitle = 'Shared',
}: SharePanelProps) {
  const [open, setOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const copyTimerRef = useRef<number | null>(null);

  const isActive =
    share.status === 'active' || share.status === 'starting' || share.status === 'reconnecting';
  const isReconnecting = share.status === 'reconnecting';
  const now = useNow(isActive);
  const guestCount = share.status === 'active' ? (share.guests?.length ?? 0) : 0;

  const status = shortStatus(share, now);
  const summary =
    share.status === 'active' && share.stats?.requests
      ? `${share.stats.requests.toLocaleString()} req · ${status}`
      : status;

  // Show the session in the browser tab title, visible while the tab is in the background.
  const tabStatus = isActive ? `${guestCount > 0 ? `(${guestCount}) ` : ''}${status}` : null;
  useEffect(() => {
    if (tabStatus === null) return;
    const pageTitle = document.title;
    document.title = `${tabStatus} · ${pageTitle}`;
    return () => {
      document.title = pageTitle;
    };
  }, [tabStatus]);

  // Announce guests joining or leaving; entries are newest-first with increasing ids.
  const { toasts, push: pushToast, dismiss: dismissToast } = useToasts();
  const lastAnnouncedRef = useRef(0);
  useEffect(() => {
    const fresh = share.activity.filter((e) => e.id > lastAnnouncedRef.current);
    if (fresh.length === 0) return;
    lastAnnouncedRef.current = fresh[0].id;
    for (const e of fresh.reverse()) {
      if (e.action !== 'guest_joined' && e.action !== 'guest_left') continue;
      const label = e.guest ? fullGuestLabel(share, e.guest) : 'Guest';
      pushToast(
        e.action === 'guest_joined'
          ? { kind: 'success', title: `${label} connected` }
          : { kind: 'neutral', title: `${label} disconnected` },
      );
    }
  }, [share.activity, share.guestLabels, share.guestNames, pushToast]);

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
    isReconnecting ? styles.reconnecting : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={styles.wrap} ref={wrapRef}>
      <button
        type="button"
        className={toggleClass}
        onClick={() => setOpen((v) => !v)}
        title={`Share open ${what} via read-only link`}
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
        {guestCount > 0 && (
          <span className={styles.badge} data-testid="share-guest-count">
            {guestCount}
          </span>
        )}
        {isActive && (
          <span className={styles.summary} data-testid="share-summary">
            {summary}
          </span>
        )}
      </button>

      {open && (
        <div className={styles.popover} data-testid="share-popover">
          {!isActive && (
            <div className={styles.idleBody}>
              <p className={styles.desc}>
                Share open {what} read-only via a relayed HTTPS link.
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
                <span
                  className={styles.liveDot}
                  data-starting={share.status !== 'active' || undefined}
                />
                <span className={styles.statusText} data-testid="share-status">
                  {statusText(share, now)}
                </span>
                <button type="button" className={styles.stopBtn} onClick={share.stop}>
                  Stop
                </button>
              </div>

              {guestCount > 0 && (
                <div className={styles.guestList} data-testid="share-guests">
                  {share.guests?.map((id) => <GuestRow key={id} share={share} id={id} />)}
                </div>
              )}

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

              {share.stats && (
                <div
                  className={styles.stats}
                  data-dim={isReconnecting || undefined}
                  data-testid="share-stats"
                >
                  <div className={styles.stat}>
                    <b>{formatDuration(now - share.stats.startedAt)}</b>
                    <span>uptime</span>
                  </div>
                  <div className={styles.stat}>
                    <b>{share.stats.requests}</b>
                    <span>requests</span>
                  </div>
                  <div className={styles.stat}>
                    <b>{formatSize(share.stats.bytesSent)}</b>
                    <span>sent</span>
                  </div>
                </div>
              )}

              {isReconnecting ? (
                <p className={styles.warning}>
                  Relay connection lost. The link stays the same — guests reconnect
                  automatically.
                </p>
              ) : (
                share.error && <p className={styles.error}>{share.error}</p>
              )}

              {sharedItems && (
                <div className={styles.section} data-testid="share-items">
                  <div className={styles.sectionTitle}>
                    {sharedItemsTitle} ({sharedItems.length})
                  </div>
                  {sharedItems.length > 0 && (
                    <div className={styles.itemList}>
                      {sharedItems.map((name, i) => (
                        <span key={`${i}:${name}`} className={styles.item}>
                          {name}
                        </span>
                      ))}
                    </div>
                  )}
                  <p className={styles.hint}>Anything you open while sharing is shared too.</p>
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
                          {entry.guest && share.guestLabels[entry.guest] && (
                            <span className={styles.logGuest}>
                              <GuestIdentity share={share} id={entry.guest} short />
                            </span>
                          )}
                          <LogMessage entry={entry} />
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

      <ToastStack toasts={toasts} onDismiss={dismissToast} />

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
            Start sharing?
          </h2>
          <ul className={styles.warningList}>
            <li>
              Anyone with the invite link can read and save all files from currently open
              {what} — as well as any {what} you open while sharing is active
              (read-only) — until you stop sharing or close this tab.
            </li>
            <li>
              Traffic is TLS-encrypted in transit and relayed through the Cloudflare
              Worker (not end-to-end encrypted), so the relay can see transferred data.
            </li>
            <li>
              Your IP address and the guest&apos;s IP address are not exposed to each other.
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
