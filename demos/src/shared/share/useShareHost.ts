import { useEffect, useMemo, useRef, useState } from 'react';
import { reconnectDelayMs } from './backoff';
import { buildShareUrl } from './hash';
import {
  startRelayHost,
  type ShareActivityEntry,
  type ShareHostHandler,
  type ShareRelayHost,
} from './relay';

export const MAX_ACTIVITY_ENTRIES = 200;

export type ShareHostStatus = 'idle' | 'starting' | 'active' | 'reconnecting' | 'error';

export interface UseShareHostOptions {
  relayUrl: string | undefined;
  handler: ShareHostHandler;
  maxActivityEntries?: number;
}

export interface ShareReconnectState {
  /** 1-based number of the pending or running reconnect attempt. */
  attempt: number;
  /** When the next attempt starts (epoch ms); `null` while an attempt is running. */
  nextAt: number | null;
}

export type GuestTraffic = Pick<ShareSessionStats, 'requests' | 'bytesSent'>;

export interface ShareSessionStats {
  /** When sharing started (epoch ms); kept across reconnects. */
  startedAt: number;
  /** Guest requests answered, including failed ones. */
  requests: number;
  bytesSent: number;
  /** When the last request was answered (epoch ms); `null` before the first one. */
  lastRequestAt: number | null;
  /** The same totals for each guest id that made a request. */
  byGuest: ReadonlyMap<string, GuestTraffic>;
}

/** `Guest A`, …, `Guest Z`, `Guest AA`, … in order of first appearance. */
export function guestLabel(index: number): string {
  let n = index;
  let letters = '';
  do {
    letters = String.fromCharCode(65 + (n % 26)) + letters;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return `Guest ${letters}`;
}

function addRequest(prev: GuestTraffic | undefined, entry: ShareActivityEntry): GuestTraffic {
  return {
    requests: (prev?.requests ?? 0) + 1,
    bytesSent: (prev?.bytesSent ?? 0) + (entry.bytes ?? 0),
  };
}

export interface ShareHostState {
  status: ShareHostStatus;
  roomCode: string | null;
  shareUrl: string | null;
  activity: ShareActivityEntry[];
  error: string | null;
  /** Set while `status === 'reconnecting'`. */
  reconnect: ShareReconnectState | null;
  /** Set from the first successful start until stop. */
  stats: ShareSessionStats | null;
  /** Ids of connected guests, or `null` if the relay does not report presence. */
  guests: string[] | null;
  /** Display labels of every guest id seen since the page loaded. */
  guestLabels: Readonly<Record<string, string>>;
  /**
   * Names guests gave themselves, by id. Unverified, so show them along with the label.
   * A map, as guests also choose their ids: `__proto__` would find something in any object.
   */
  guestNames: ReadonlyMap<string, string>;
  start: () => Promise<void>;
  stop: () => void;
  clearActivity: () => void;
  notifyManifestChanged: () => void;
}

interface Controller {
  start: () => Promise<void>;
  stop: () => void;
  clearActivity: () => void;
  notifyManifestChanged: () => void;
  dispose: () => void;
}

export function useShareHost(opts: UseShareHostOptions): ShareHostState {
  const [status, setStatus] = useState<ShareHostStatus>('idle');
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [activity, setActivity] = useState<ShareActivityEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [reconnect, setReconnect] = useState<ShareReconnectState | null>(null);
  const [stats, setStats] = useState<ShareSessionStats | null>(null);
  const [guests, setGuests] = useState<string[] | null>(null);
  const [guestLabels, setGuestLabels] = useState<Readonly<Record<string, string>>>({});
  const [guestNames, setGuestNames] = useState<ReadonlyMap<string, string>>(new Map());

  const optsRef = useRef(opts);
  optsRef.current = opts;

  // All callbacks only touch refs and state setters, so one controller lives for the hook's lifetime.
  const ctl = useMemo<Controller>(() => {
    let host: ShareRelayHost | null = null;
    let connecting: AbortController | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    // Room code of the current session; kept while reconnecting so the invite link survives.
    let sessionRoom: string | null = null;
    let failedAttempts = 0;
    // Guests reported by the relay; kept across a reconnect so only real changes get logged.
    let guestIds = new Set<string>();
    // The first presence update after a reconnect replaces the set without logging: guests'
    // event streams were closed during the outage and their rejoin is logged as it happens.
    let silentPresence = false;
    // Like the activity log, labels outlive a session so old log rows keep theirs.
    const labels = new Map<string, string>();

    const labelGuest = (id: string) => {
      if (labels.has(id)) return;
      labels.set(id, guestLabel(labels.size));
      setGuestLabels(Object.fromEntries(labels));
    };

    const clearRetryTimer = () => {
      if (retryTimer !== null) clearTimeout(retryTimer);
      retryTimer = null;
    };

    const teardown = () => {
      clearRetryTimer();
      connecting?.abort();
      connecting = null;
      const h = host;
      host = null;
      h?.stop();
      sessionRoom = null;
      failedAttempts = 0;
      guestIds = new Set();
      silentPresence = false;
    };

    // Each relay connection numbers its entries from 1, so re-key them for the whole hook lifetime.
    let nextActivityId = 1;
    const pushActivity = (raw: ShareActivityEntry) => {
      const entry = { ...raw, id: nextActivityId++ };
      if (entry.guest) labelGuest(entry.guest);
      if (entry.action === 'request' || entry.action === 'request_error') {
        setStats((prev) =>
          prev && {
            ...prev,
            ...addRequest(prev, entry),
            lastRequestAt: entry.at,
            byGuest: entry.guest
              ? new Map(prev.byGuest).set(
                  entry.guest,
                  addRequest(prev.byGuest.get(entry.guest), entry),
                )
              : prev.byGuest,
          },
        );
      }
      const max = optsRef.current.maxActivityEntries ?? MAX_ACTIVITY_ENTRIES;
      setActivity((prev) => {
        const next = [entry, ...prev];
        return next.length > max ? next.slice(0, max) : next;
      });
    };

    const onGuests = (ids: string[], names?: ReadonlyMap<string, string>) => {
      const next = new Set(ids);
      for (const id of next) labelGuest(id);
      // Guests that left keep their names for old log rows.
      setGuestNames((prev) => {
        const merged = new Map(prev);
        for (const id of next) {
          const name = names?.get(id);
          if (name) merged.set(id, name);
          else merged.delete(id);
        }
        return merged;
      });
      if (!silentPresence) {
        for (const id of next) {
          if (!guestIds.has(id)) pushActivity({ id: 0, at: Date.now(), action: 'guest_joined', guest: id });
        }
        for (const id of guestIds) {
          if (!next.has(id)) pushActivity({ id: 0, at: Date.now(), action: 'guest_left', guest: id });
        }
      }
      silentPresence = false;
      guestIds = next;
      setGuests([...next]);
    };

    /** Resolves `true` on success, `false` on failure, `null` if superseded by stop/start. */
    const connect = async (relayUrl: string, room: string | undefined): Promise<boolean | null> => {
      const ctrl = new AbortController();
      connecting = ctrl;
      try {
        const h = await startRelayHost({
          relayUrl,
          roomCode: room,
          signal: ctrl.signal,
          handler: (op, query, signal) => optsRef.current.handler(op, query, signal),
          onActivity: pushActivity,
          onGuests,
          onError: (err) => setError(err.message),
          onClose: () => {
            if (host !== h) return;
            host = null;
            silentPresence = true;
            scheduleReconnect(relayUrl);
          },
        });
        if (connecting !== ctrl) {
          h.stop();
          return null;
        }
        connecting = null;
        host = h;
        sessionRoom = h.roomCode;
        failedAttempts = 0;
        setRoomCode(h.roomCode);
        setReconnect(null);
        setError(null);
        setStatus('active');
        return true;
      } catch (err) {
        if (connecting !== ctrl) return null;
        connecting = null;
        setError(err instanceof Error ? err.message : String(err));
        return false;
      }
    };

    const scheduleReconnect = (relayUrl: string) => {
      const room = sessionRoom;
      if (!room) return;
      const delay = reconnectDelayMs(failedAttempts);
      setStatus('reconnecting');
      setReconnect({ attempt: failedAttempts + 1, nextAt: Date.now() + delay });
      clearRetryTimer();
      retryTimer = setTimeout(() => {
        retryTimer = null;
        setReconnect({ attempt: failedAttempts + 1, nextAt: null });
        void connect(relayUrl, room).then((ok) => {
          if (ok !== false) return;
          failedAttempts++;
          scheduleReconnect(relayUrl);
        });
      }, delay);
    };

    return {
      async start() {
        if (host || connecting || sessionRoom) return;
        const relayUrl = optsRef.current.relayUrl;
        if (!relayUrl) {
          setError('Relay server URL is not configured.');
          setStatus('error');
          return;
        }
        setStatus('starting');
        setError(null);
        setGuests(null);
        // A failed initial start does not retry: there is no link anyone could be waiting on yet.
        const ok = await connect(relayUrl, undefined);
        if (ok === false) setStatus('error');
        if (ok) {
          setStats({
            startedAt: Date.now(),
            requests: 0,
            bytesSent: 0,
            lastRequestAt: null,
            byGuest: new Map(),
          });
        }
      },
      stop() {
        teardown();
        setRoomCode(null);
        setReconnect(null);
        setStats(null);
        setGuests(null);
        setStatus('idle');
        setError(null);
      },
      clearActivity() {
        setActivity([]);
      },
      notifyManifestChanged() {
        host?.notifyManifestChanged();
      },
      dispose: teardown,
    };
  }, []);

  useEffect(() => {
    window.addEventListener('beforeunload', ctl.dispose);
    return () => {
      window.removeEventListener('beforeunload', ctl.dispose);
      ctl.dispose();
    };
  }, [ctl]);

  const shareUrl = useMemo(
    () => (roomCode ? buildShareUrl(roomCode) : null),
    [roomCode],
  );

  return {
    status,
    roomCode,
    shareUrl,
    activity,
    error,
    reconnect,
    stats,
    guests,
    guestLabels,
    guestNames,
    start: ctl.start,
    stop: ctl.stop,
    clearActivity: ctl.clearActivity,
    notifyManifestChanged: ctl.notifyManifestChanged,
  };
}
