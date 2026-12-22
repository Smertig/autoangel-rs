import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildShareUrl } from './hash';
import {
  startRelayHost,
  type ShareActivityEntry,
  type ShareHostHandler,
  type ShareRelayHost,
} from './relay';

export const MAX_ACTIVITY_ENTRIES = 200;

export type ShareHostStatus = 'idle' | 'starting' | 'active' | 'error';

export interface UseShareHostOptions {
  relayUrl: string | undefined;
  handler: ShareHostHandler;
  maxActivityEntries?: number;
}

export interface ShareHostState {
  status: ShareHostStatus;
  roomCode: string | null;
  shareUrl: string | null;
  activity: ShareActivityEntry[];
  error: string | null;
  start: () => Promise<void>;
  stop: () => void;
  clearActivity: () => void;
  notifyManifestChanged: () => void;
}

export function useShareHost(opts: UseShareHostOptions): ShareHostState {
  const [status, setStatus] = useState<ShareHostStatus>('idle');
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [activity, setActivity] = useState<ShareActivityEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  const hostRef = useRef<ShareRelayHost | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const maxEntries = opts.maxActivityEntries ?? MAX_ACTIVITY_ENTRIES;

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    const host = hostRef.current;
    hostRef.current = null;
    host?.stop();
    setRoomCode(null);
    setStatus('idle');
    setError(null);
  }, []);

  const start = useCallback(async () => {
    if (hostRef.current || abortRef.current) return;
    const relayUrl = optsRef.current.relayUrl;
    if (!relayUrl) {
      setError('Relay server URL is not configured.');
      setStatus('error');
      return;
    }

    const abortCtrl = new AbortController();
    abortRef.current = abortCtrl;
    setStatus('starting');
    setError(null);

    try {
      const host = await startRelayHost({
        relayUrl,
        signal: abortCtrl.signal,
        handler: (op, query, signal) => optsRef.current.handler(op, query, signal),
        onActivity: (entry) => {
          setActivity((prev) => {
            const next = [entry, ...prev];
            return next.length > maxEntries ? next.slice(0, maxEntries) : next;
          });
        },
        onError: (err) => setError(err.message),
        onClose: () => {
          if (hostRef.current !== host) return;
          hostRef.current = null;
          setRoomCode(null);
          setStatus('error');
        },
      });
      if (abortRef.current !== abortCtrl) {
        host.stop();
        return;
      }
      abortRef.current = null;
      hostRef.current = host;
      setRoomCode(host.roomCode);
      setStatus('active');
    } catch (err) {
      if (abortRef.current !== abortCtrl) return;
      abortRef.current = null;
      setError(err instanceof Error ? err.message : String(err));
      setStatus('error');
    }
  }, [maxEntries]);

  const notifyManifestChanged = useCallback(() => {
    hostRef.current?.notifyManifestChanged();
  }, []);

  const clearActivity = useCallback(() => setActivity([]), []);

  useEffect(() => {
    const onBeforeUnload = () => {
      abortRef.current?.abort();
      hostRef.current?.stop();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      abortRef.current?.abort();
      abortRef.current = null;
      hostRef.current?.stop();
      hostRef.current = null;
    };
  }, []);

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
    start,
    stop,
    clearActivity,
    notifyManifestChanged,
  };
}
