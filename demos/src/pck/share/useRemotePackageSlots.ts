import { useCallback, useEffect, useRef, useState } from 'react';
import { buildTree } from '@shared/components/FileTree';
import { reconnectDelayMs } from '@shared/share/backoff';
import {
  RelayOfflineError,
  fetchRelay,
  generateGuestId,
  subscribeRelayEvents,
} from '@shared/share/relay';
import { PackageRemovedError, type PackageSlot } from '../usePackageSlots';
import {
  PCK_OP_FILE,
  PCK_OP_MANIFEST,
  PCK_OP_REFS,
  isValidPckManifest,
  isValidPckRefs,
  type PckRefs,
} from './protocol';
import { useTransfers, type TransferState } from './transfers';

export type RemoteConnectionState =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'error';

export interface RemoteRetryState {
  /** 1-based number of the pending or running reconnect attempt. */
  attempt: number;
  /** When the next attempt starts (epoch ms); `null` while an attempt is running. */
  nextAt: number | null;
}

/** How far the guest got towards receiving the host's package list. */
export type JoinState =
  | { stage: 'relay' }
  | { stage: 'host' }
  /** `size` is `null` when the relay does not report it. */
  | { stage: 'download'; received: number; size: number | null };

export interface UseRemotePackageSlotsResult {
  slots: PackageSlot[];
  manifestReceived: boolean;
  /** Whether the host has reference indexing on, so {@link UseRemotePackageSlotsResult.getRefs} works. */
  indexingEnabled: boolean;
  connectionState: RemoteConnectionState;
  /** Meaningful until `manifestReceived`. */
  join: JoinState;
  error: string | null;
  /** Set while `connectionState === 'reconnecting'`. */
  retry: RemoteRetryState | null;
  /** File downloads made through {@link UseRemotePackageSlotsResult.getFile}. */
  transfers: TransferState;
  getFile: (pkgId: number, path: string) => Promise<Uint8Array>;
  /** Fetch the host's index references of one file. */
  getRefs: (path: string, signal?: AbortSignal) => Promise<PckRefs>;
  /** Reconnect immediately, skipping any pending backoff delay. */
  reconnect: () => void;
  disconnect: () => void;
}

export function useRemotePackageSlots(
  roomCode: string,
  relayUrl: string | undefined,
): UseRemotePackageSlotsResult {
  const [slots, setSlots] = useState<PackageSlot[]>([]);
  const [manifestReceived, setManifestReceived] = useState(false);
  const [indexingEnabled, setIndexingEnabled] = useState(false);
  const [connectionState, setConnectionState] = useState<RemoteConnectionState>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState<RemoteRetryState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [guestId] = useState(generateGuestId);
  const [streamOpen, setStreamOpen] = useState(false);
  const { state: transfers, track } = useTransfers();
  // Separate from `transfers`, which lists only the files the guest asked for.
  const { state: manifestTransfers, track: trackManifest } = useTransfers();
  const slotsRef = useRef(slots);
  slotsRef.current = slots;
  // Consecutive failed connection attempts; drives the backoff and survives effect re-runs.
  const failedAttemptsRef = useRef(0);
  const loadedRoomRef = useRef<string | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current !== null) clearTimeout(retryTimerRef.current);
    retryTimerRef.current = null;
  }, []);

  const abortRef = useRef<AbortController | null>(null);
  const unsubscribeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!relayUrl) {
      setConnectionState('error');
      setError('Relay server URL is not configured.');
      return;
    }

    let cancelled = false;
    let hostOffline = false;
    let nextLoadId = 0;
    let appliedLoadId = 0;
    let lastErrorProbeAt = 0;
    let manifestCtrl: AbortController | null = null;
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    // A retry keeps the last known slots so the tree stays browsable while reconnecting.
    if (loadedRoomRef.current !== roomCode) {
      loadedRoomRef.current = roomCode;
      failedAttemptsRef.current = 0;
      setSlots([]);
      setManifestReceived(false);
      setIndexingEnabled(false);
      setError(null);
    }
    if (failedAttemptsRef.current > 0) {
      setConnectionState('reconnecting');
      setRetry({ attempt: failedAttemptsRef.current, nextAt: null });
    } else {
      setConnectionState('connecting');
    }

    setStreamOpen(false);

    const stopEvents = () => {
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
    };

    /** Give up on this connection and retry from scratch after the backoff delay. */
    const scheduleRetry = () => {
      if (cancelled || retryTimerRef.current !== null) return;
      hostOffline = true;
      manifestCtrl?.abort();
      stopEvents();
      const delay = reconnectDelayMs(failedAttemptsRef.current);
      failedAttemptsRef.current++;
      setConnectionState('reconnecting');
      setRetry({ attempt: failedAttemptsRef.current, nextAt: Date.now() + delay });
      retryTimerRef.current = setTimeout(() => {
        retryTimerRef.current = null;
        setAttempt((n) => n + 1);
      }, delay);
    };

    const loadManifest = async () => {
      if (cancelled || hostOffline) return;
      manifestCtrl?.abort();
      const thisCtrl = new AbortController();
      manifestCtrl = thisCtrl;
      const loadId = ++nextLoadId;
      const onParentAbort = () => thisCtrl.abort();
      ctrl.signal.addEventListener('abort', onParentAbort, { once: true });

      try {
        const data = await trackManifest('package list', () =>
          fetchRelay(relayUrl, roomCode, PCK_OP_MANIFEST, undefined, {
            signal: thisCtrl.signal,
            guestId,
          }),
        );
        let raw: unknown;
        try {
          raw = JSON.parse(new TextDecoder().decode(data));
        } catch (parseErr) {
          // Malformed JSON is an invalid manifest, not a transient failure worth retrying.
          if (!(parseErr instanceof SyntaxError)) throw parseErr;
          raw = undefined;
        }
        if (cancelled || hostOffline || thisCtrl.signal.aborted || loadId < appliedLoadId) return;
        if (!isValidPckManifest(raw)) {
          hostOffline = true;
          stopEvents();
          setRetry(null);
          setConnectionState('error');
          setError('Received invalid manifest from host.');
          return;
        }
        appliedLoadId = loadId;
        failedAttemptsRef.current = 0;
        setRetry(null);
        setManifestReceived(true);
        setIndexingEnabled(raw.indexingEnabled ?? false);
        setConnectionState('connected');
        setError(null);
        setSlots(
          raw.slots.map((m) => ({
            ...m,
            tree: buildTree(m.fileList),
          })),
        );
      } catch (err) {
        if (cancelled || hostOffline || thisCtrl.signal.aborted || loadId < appliedLoadId) return;
        setError(err instanceof Error ? err.message : String(err));
        scheduleRetry();
      } finally {
        ctrl.signal.removeEventListener('abort', onParentAbort);
      }
    };

    // The manifest is fetched once the stream is open, so changes in between are not missed.
    // If the stream cannot open, `onError` fetches it to find out why.
    const unsubscribe = subscribeRelayEvents(relayUrl, roomCode, {
      onOpen: () => {
        if (cancelled || hostOffline) return;
        setStreamOpen(true);
        void loadManifest();
      },
      onManifestChanged: () => {
        if (!cancelled && !hostOffline) void loadManifest();
      },
      onHostOffline: () => {
        if (cancelled) return;
        setError('Host stopped sharing.');
        scheduleRetry();
      },
      onError: () => {
        if (cancelled || hostOffline) return;
        const now = Date.now();
        if (now - lastErrorProbeAt < 2_000) return;
        lastErrorProbeAt = now;
        void loadManifest();
      },
    }, { guestId });
    unsubscribeRef.current = unsubscribe;

    return () => {
      cancelled = true;
      clearRetryTimer();
      manifestCtrl?.abort();
      ctrl.abort();
      abortRef.current = null;
      stopEvents();
    };
  }, [roomCode, relayUrl, attempt, clearRetryTimer, guestId, trackManifest]);

  const getFile = useCallback(
    async (pkgId: number, path: string): Promise<Uint8Array> => {
      if (!relayUrl) throw new PackageRemovedError('Relay server URL is not configured.');
      const pckName = slotsRef.current.find((s) => s.pkgId === pkgId)?.pckName ?? `#${pkgId}`;
      try {
        return await track(`${pckName}:${path}`, () =>
          fetchRelay(
            relayUrl,
            roomCode,
            PCK_OP_FILE,
            { pkgId: String(pkgId), path },
            { signal: abortRef.current?.signal, guestId },
          ),
        );
      } catch (err) {
        if (err instanceof RelayOfflineError) {
          throw new PackageRemovedError(err.message);
        }
        throw err;
      }
    },
    [relayUrl, roomCode, guestId, track],
  );

  const getRefs = useCallback(
    async (path: string, signal?: AbortSignal): Promise<PckRefs> => {
      if (!relayUrl) throw new Error('Relay server URL is not configured.');
      const res = await fetchRelay(relayUrl, roomCode, PCK_OP_REFS, { path }, { signal, guestId });
      const raw: unknown = await res.json();
      if (!isValidPckRefs(raw)) throw new Error('Received invalid references from host.');
      return raw;
    },
    [relayUrl, roomCode, guestId],
  );

  const disconnect = useCallback(() => {
    clearRetryTimer();
    setRetry(null);
    abortRef.current?.abort();
    unsubscribeRef.current?.();
    unsubscribeRef.current = null;
    setConnectionState('disconnected');
  }, [clearRetryTimer]);

  const reconnect = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  // The newest request; an older one may linger until its abort settles.
  const manifestTransfer = manifestTransfers.active.at(-1);
  let join: JoinState = { stage: streamOpen ? 'host' : 'relay' };
  if (manifestTransfer && (manifestTransfer.size !== null || manifestTransfer.received > 0)) {
    join = {
      stage: 'download',
      received: manifestTransfer.received,
      size: manifestTransfer.size,
    };
  }

  return {
    slots,
    manifestReceived,
    indexingEnabled,
    connectionState,
    join,
    error,
    retry,
    transfers,
    getFile,
    getRefs,
    reconnect,
    disconnect,
  };
}
