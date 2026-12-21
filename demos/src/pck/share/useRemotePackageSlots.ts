import { useCallback, useEffect, useRef, useState } from 'react';
import { buildTree } from '@shared/components/FileTree';
import {
  ShareClientSession,
  ShareDisconnectedError,
  ShareRpcError,
} from '@shared/share/session';
import type { ShareTransportFactory } from '@shared/share/transport';
import { PackageRemovedError, type PackageSlot } from '../usePackageSlots';
import {
  PCK_EVENT_MANIFEST,
  PCK_METHOD_GET_FILE,
  PCK_SHARE_APP,
  type PckManifest,
  type RemoteSlotMeta,
} from './protocol';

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

function isValidSlotMeta(value: unknown): value is RemoteSlotMeta {
  if (typeof value !== 'object' || value === null) return false;
  const s = value as Record<string, unknown>;
  return (
    typeof s.pkgId === 'number' &&
    Number.isSafeInteger(s.pkgId) &&
    typeof s.stem === 'string' &&
    typeof s.colorIndex === 'number' &&
    Number.isSafeInteger(s.colorIndex) &&
    typeof s.color === 'string' &&
    typeof s.version === 'number' &&
    typeof s.fileCount === 'number' &&
    typeof s.pckName === 'string' &&
    typeof s.pckSize === 'number' &&
    typeof s.fileId === 'string' &&
    Array.isArray(s.fileList) &&
    s.fileList.every((p) => typeof p === 'string')
  );
}

export function isValidPckManifest(value: unknown): value is PckManifest {
  if (typeof value !== 'object' || value === null) return false;
  const m = value as Record<string, unknown>;
  return (
    typeof m.seq === 'number' &&
    Number.isSafeInteger(m.seq) &&
    Array.isArray(m.slots) &&
    m.slots.every(isValidSlotMeta)
  );
}

export function useRemotePackageSlots(
  roomCode: string,
  transport: ShareTransportFactory,
): UseRemotePackageSlotsResult {
  const [slots, setSlots] = useState<PackageSlot[]>([]);
  const [manifestReceived, setManifestReceived] = useState(false);
  const [connectionState, setConnectionState] = useState<RemoteConnectionState>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const clientRef = useRef<ShareClientSession | null>(null);
  const lastSeqRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const abortCtrl = new AbortController();
    lastSeqRef.current = 0;
    setConnectionState('connecting');
    setError(null);
    setSlots([]);
    setManifestReceived(false);

    const client = new ShareClientSession({
      app: PCK_SHARE_APP,
      roomCode,
      transport,
      transportOptions: { signal: abortCtrl.signal },
      onClose: (reason) => {
        if (cancelled) return;
        setConnectionState('disconnected');
        if (reason) setError(reason);
      },
    });

    client.onEvent(PCK_EVENT_MANIFEST, (raw) => {
      if (cancelled) return;
      if (!isValidPckManifest(raw)) {
        setError('Received invalid manifest from host.');
        client.disconnect();
        return;
      }
      if (raw.seq <= lastSeqRef.current) return;
      lastSeqRef.current = raw.seq;
      setManifestReceived(true);
      setSlots(
        raw.slots.map((m) => ({
          ...m,
          tree: buildTree(m.fileList),
        })),
      );
    });

    clientRef.current = client;

    void client.connect().then(
      () => {
        if (cancelled) {
          client.disconnect();
          return;
        }
        setConnectionState('connected');
      },
      (err: unknown) => {
        if (cancelled) return;
        setConnectionState('error');
        setError(err instanceof Error ? err.message : String(err));
      },
    );

    return () => {
      cancelled = true;
      abortCtrl.abort();
      clientRef.current = null;
      client.disconnect();
    };
  }, [roomCode, transport, attempt]);

  const getFile = useCallback(async (pkgId: number, path: string): Promise<Uint8Array> => {
    const client = clientRef.current;
    if (!client) throw new PackageRemovedError('Not connected');
    try {
      return await client.requestBytes(PCK_METHOD_GET_FILE, { pkgId, path });
    } catch (err) {
      if (
        err instanceof ShareDisconnectedError ||
        (err instanceof ShareRpcError && err.code === 'REMOVED')
      ) {
        throw new PackageRemovedError(err.message);
      }
      throw err;
    }
  }, []);

  const disconnect = useCallback(() => {
    clientRef.current?.disconnect();
  }, []);

  const reconnect = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  return { slots, manifestReceived, connectionState, error, getFile, reconnect, disconnect };
}
