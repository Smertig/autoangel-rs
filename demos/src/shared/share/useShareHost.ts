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

export interface ShareHostState {
  status: ShareHostStatus;
  roomCode: string | null;
  shareUrl: string | null;
  activity: ShareActivityEntry[];
  error: string | null;
  /** Set while `status === 'reconnecting'`. */
  reconnect: ShareReconnectState | null;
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
    };

    // Each relay connection numbers its entries from 1, so re-key them for the whole hook lifetime.
    let nextActivityId = 1;
    const pushActivity = (raw: ShareActivityEntry) => {
      const entry = { ...raw, id: nextActivityId++ };
      const max = optsRef.current.maxActivityEntries ?? MAX_ACTIVITY_ENTRIES;
      setActivity((prev) => {
        const next = [entry, ...prev];
        return next.length > max ? next.slice(0, max) : next;
      });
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
          onError: (err) => setError(err.message),
          onClose: () => {
            if (host !== h) return;
            host = null;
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
        // A failed initial start does not retry: there is no link anyone could be waiting on yet.
        if ((await connect(relayUrl, undefined)) === false) setStatus('error');
      },
      stop() {
        teardown();
        setRoomCode(null);
        setReconnect(null);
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
    start: ctl.start,
    stop: ctl.stop,
    clearActivity: ctl.clearActivity,
    notifyManifestChanged: ctl.notifyManifestChanged,
  };
}
