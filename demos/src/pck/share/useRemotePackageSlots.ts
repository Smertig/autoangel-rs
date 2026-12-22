import { useCallback, useEffect, useRef, useState } from 'react';
import { buildTree } from '@shared/components/FileTree';
import {
  RelayOfflineError,
  fetchRelay,
  subscribeRelayEvents,
} from '@shared/share/relay';
import { PackageRemovedError, type PackageSlot } from '../usePackageSlots';
import { PCK_OP_FILE, PCK_OP_MANIFEST, isValidPckManifest } from './protocol';

export type RemoteConnectionState = 'connecting' | 'connected' | 'disconnected' | 'error';

export interface UseRemotePackageSlotsResult {
  slots: PackageSlot[];
  manifestReceived: boolean;
  connectionState: RemoteConnectionState;
  error: string | null;
  getFile: (pkgId: number, path: string) => Promise<Uint8Array>;
  reconnect: () => void;
  disconnect: () => void;
}

export function useRemotePackageSlots(
  roomCode: string,
  relayUrl: string | undefined,
): UseRemotePackageSlotsResult {
  const [slots, setSlots] = useState<PackageSlot[]>([]);
  const [manifestReceived, setManifestReceived] = useState(false);
  const [connectionState, setConnectionState] = useState<RemoteConnectionState>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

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

    setConnectionState('connecting');
    setError(null);
    setSlots([]);
    setManifestReceived(false);

    const stopEvents = () => {
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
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
        const res = await fetchRelay(relayUrl, roomCode, PCK_OP_MANIFEST, undefined, {
          signal: thisCtrl.signal,
        });
        const raw: unknown = await res.json();
        if (cancelled || hostOffline || thisCtrl.signal.aborted || loadId < appliedLoadId) return;
        if (!isValidPckManifest(raw)) {
          hostOffline = true;
          stopEvents();
          setConnectionState('error');
          setError('Received invalid manifest from host.');
          return;
        }
        appliedLoadId = loadId;
        setManifestReceived(true);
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
        if (err instanceof RelayOfflineError) {
          hostOffline = true;
          stopEvents();
          setConnectionState('disconnected');
        } else {
          setConnectionState('error');
        }
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        ctrl.signal.removeEventListener('abort', onParentAbort);
      }
    };

    // Subscribe before the initial manifest fetch so changes in the gap are not missed.
    const unsubscribe = subscribeRelayEvents(relayUrl, roomCode, {
      onOpen: () => {
        if (!cancelled && !hostOffline) void loadManifest();
      },
      onManifestChanged: () => {
        if (!cancelled && !hostOffline) void loadManifest();
      },
      onHostOffline: () => {
        if (cancelled) return;
        hostOffline = true;
        manifestCtrl?.abort();
        stopEvents();
        setConnectionState('disconnected');
        setError('Host stopped sharing.');
      },
      onError: () => {
        if (cancelled || hostOffline) return;
        const now = Date.now();
        if (now - lastErrorProbeAt < 2_000) return;
        lastErrorProbeAt = now;
        void loadManifest();
      },
    });
    unsubscribeRef.current = unsubscribe;

    void loadManifest();

    return () => {
      cancelled = true;
      manifestCtrl?.abort();
      ctrl.abort();
      abortRef.current = null;
      stopEvents();
    };
  }, [roomCode, relayUrl, attempt]);

  const getFile = useCallback(
    async (pkgId: number, path: string): Promise<Uint8Array> => {
      if (!relayUrl) throw new PackageRemovedError('Relay server URL is not configured.');
      try {
        const res = await fetchRelay(
          relayUrl,
          roomCode,
          PCK_OP_FILE,
          { pkgId: String(pkgId), path },
          { signal: abortRef.current?.signal },
        );
        return new Uint8Array(await res.arrayBuffer());
      } catch (err) {
        if (err instanceof RelayOfflineError) {
          throw new PackageRemovedError(err.message);
        }
        throw err;
      }
    },
    [relayUrl, roomCode],
  );

  const disconnect = useCallback(() => {
    abortRef.current?.abort();
    unsubscribeRef.current?.();
    unsubscribeRef.current = null;
    setConnectionState('disconnected');
  }, []);

  const reconnect = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  return { slots, manifestReceived, connectionState, error, getFile, reconnect, disconnect };
}
