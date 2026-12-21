import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildShareUrl } from './hash';
import {
  ShareHostSession,
  type ShareActivityEntry,
  type ShareAppId,
  type ShareGuestInfo,
} from './session';
import type { ShareTransportFactory, TransportOptions } from './transport';

export const MAX_ACTIVITY_ENTRIES = 200;

export type ShareHostStatus = 'idle' | 'starting' | 'active' | 'error';

export interface UseShareHostOptions {
  app: ShareAppId;
  transport: ShareTransportFactory;
  transportOptions?: TransportOptions;
  /** Called before `session.start()` so the demo can register its RPC methods. */
  configure: (session: ShareHostSession) => void;
  /** Events pushed immediately to each newly connected guest. */
  getInitialEvents?: () => Array<{ name: string; payload: unknown }>;
  maxActivityEntries?: number;
}

export interface ShareHostState {
  status: ShareHostStatus;
  roomCode: string | null;
  shareUrl: string | null;
  guests: ShareGuestInfo[];
  activity: ShareActivityEntry[];
  error: string | null;
  start: () => Promise<void>;
  stop: () => void;
  clearActivity: () => void;
  broadcastEvent: (name: string, payload: unknown) => void;
}

export function useShareHost(opts: UseShareHostOptions): ShareHostState {
  const [status, setStatus] = useState<ShareHostStatus>('idle');
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [guests, setGuests] = useState<ShareGuestInfo[]>([]);
  const [activity, setActivity] = useState<ShareActivityEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  const sessionRef = useRef<ShareHostSession | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const maxEntries = opts.maxActivityEntries ?? MAX_ACTIVITY_ENTRIES;

  const stop = useCallback(() => {
    const session = sessionRef.current;
    sessionRef.current = null;
    session?.stop();
    setRoomCode(null);
    setGuests([]);
    setStatus('idle');
    setError(null);
  }, []);

  const start = useCallback(async () => {
    if (sessionRef.current) return;
    setStatus('starting');
    setError(null);

    const session = new ShareHostSession({
      app: optsRef.current.app,
      transport: optsRef.current.transport,
      transportOptions: optsRef.current.transportOptions,
      getInitialEvents: () => optsRef.current.getInitialEvents?.() ?? [],
      onGuestsChange: (next) => setGuests(next),
      onActivity: (entry) => {
        setActivity((prev) => {
          const next = [entry, ...prev];
          return next.length > maxEntries ? next.slice(0, maxEntries) : next;
        });
      },
      onError: (err) => setError(err.message),
    });

    optsRef.current.configure(session);
    sessionRef.current = session;

    try {
      const code = await session.start();
      if (sessionRef.current !== session) {
        session.stop();
        return;
      }
      setRoomCode(code);
      setStatus('active');
    } catch (err) {
      if (sessionRef.current === session) {
        sessionRef.current = null;
        session.stop();
        setError(err instanceof Error ? err.message : String(err));
        setStatus('error');
      }
    }
  }, [maxEntries]);

  const broadcastEvent = useCallback((name: string, payload: unknown) => {
    sessionRef.current?.broadcastEvent(name, payload);
  }, []);

  const clearActivity = useCallback(() => setActivity([]), []);

  useEffect(() => {
    const onBeforeUnload = () => {
      sessionRef.current?.stop();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      sessionRef.current?.stop();
      sessionRef.current = null;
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
    guests,
    activity,
    error,
    start,
    stop,
    clearActivity,
    broadcastEvent,
  };
}
