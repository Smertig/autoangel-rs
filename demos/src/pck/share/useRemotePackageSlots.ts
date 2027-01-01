import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildTree, type TreeNode } from '@shared/components/FileTree';
import { reconnectDelayMs } from '@shared/share/backoff';
import {
  RelayOfflineError,
  fetchRelay,
  generateGuestId,
  subscribeRelayEvents,
} from '@shared/share/relay';
import { PackageRemovedError, type LoadingEntry, type PackageSlot } from '../usePackageSlots';
import {
  MANIFEST_WITHOUT_LISTS,
  PCK_OP_FILE,
  PCK_OP_FILE_LIST,
  PCK_OP_MANIFEST,
  PCK_OP_REFS,
  isValidFileList,
  isValidPckManifest,
  isValidPckRefs,
  type PckRefs,
  type RemoteSlotMeta,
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

/** How far the guest got towards showing the host's packages. */
export type JoinState =
  | { stage: 'relay' }
  | { stage: 'host' }
  /** Bytes of the running file list downloads; `size` is `null` until all sizes are known. */
  | { stage: 'lists'; received: number; size: number | null };

/**
 * File lists downloaded at once. The relay caps concurrent requests per room, shared by all
 * guests and their file downloads.
 */
const MAX_LIST_DOWNLOADS = 4;

interface LoadedList {
  fileId: string;
  fileList: string[];
  tree: TreeNode;
}

function toLoadedList(fileId: string, fileList: string[]): LoadedList {
  return { fileId, fileList, tree: buildTree(fileList) };
}

/** Malformed JSON becomes `undefined`, which fails validation: retrying would not help. */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export interface UseRemotePackageSlotsResult {
  /** Every package open on the host; a new array for each manifest. */
  packages: RemoteSlotMeta[];
  /** Packages whose file list has arrived. */
  slots: PackageSlot[];
  /** Packages whose file list is still on its way. */
  loadingEntries: LoadingEntry[];
  manifestReceived: boolean;
  /** Whether the host has reference indexing on, so {@link UseRemotePackageSlotsResult.getRefs} works. */
  indexingEnabled: boolean;
  /** Changes when the host edits files. */
  revision: number;
  connectionState: RemoteConnectionState;
  /** Meaningful until the first of `slots` arrives. */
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
  /** Name shown to the host, if the guest gave one. */
  guestName: string | null = null,
): UseRemotePackageSlotsResult {
  const [packages, setPackages] = useState<RemoteSlotMeta[]>([]);
  // By pkgId. The ref is the source of truth, readable by downloads between renders.
  const listsRef = useRef<ReadonlyMap<number, LoadedList>>(new Map());
  const [lists, setLists] = useState(listsRef.current);
  const updateLists = useCallback((next: ReadonlyMap<number, LoadedList>) => {
    listsRef.current = next;
    setLists(next);
  }, []);
  const [manifestReceived, setManifestReceived] = useState(false);
  const [indexingEnabled, setIndexingEnabled] = useState(false);
  const [revision, setRevision] = useState(0);
  const [connectionState, setConnectionState] = useState<RemoteConnectionState>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState<RemoteRetryState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [guestId] = useState(generateGuestId);
  const [streamOpen, setStreamOpen] = useState(false);
  const { state: transfers, track } = useTransfers();
  // Separate from `transfers`, which lists only the files the guest asked for. Labelled by pkgId.
  const { state: listTransfers, track: trackList } = useTransfers();

  const slots = useMemo<PackageSlot[]>(
    () =>
      packages.flatMap((m) => {
        const list = lists.get(m.pkgId);
        return list ? [{ ...m, fileList: list.fileList, tree: list.tree }] : [];
      }),
    [packages, lists],
  );
  const loadingEntries = useMemo<LoadingEntry[]>(
    () =>
      packages
        .filter((m) => !lists.has(m.pkgId))
        .map((m) => {
          const t = listTransfers.active.find((a) => a.label === String(m.pkgId));
          return {
            pkgId: m.pkgId,
            stem: m.stem,
            color: m.color,
            fileCount: m.fileCount,
            progress: t?.size ? Math.min(100, Math.floor((t.received / t.size) * 100)) : null,
          };
        }),
    [packages, lists, listTransfers],
  );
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
    /** Packages of the newest manifest. */
    let current: RemoteSlotMeta[] = [];
    /** Running file list downloads by pkgId. */
    const listDownloads = new Map<number, { fileId: string; ctrl: AbortController }>();
    const ctrl = new AbortController();
    ctrl.signal.addEventListener('abort', () => abortListDownloads(), { once: true });
    abortRef.current = ctrl;

    // A retry keeps the last known slots so the tree stays browsable while reconnecting.
    if (loadedRoomRef.current !== roomCode) {
      loadedRoomRef.current = roomCode;
      failedAttemptsRef.current = 0;
      setPackages([]);
      updateLists(new Map());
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

    const abortListDownloads = () => {
      for (const d of listDownloads.values()) d.ctrl.abort();
      listDownloads.clear();
    };

    /** The host sent something unusable, so retrying would not help. */
    const failInvalid = (message: string) => {
      hostOffline = true;
      abortListDownloads();
      stopEvents();
      setRetry(null);
      setConnectionState('error');
      setError(message);
    };

    /** Give up on this connection and retry from scratch after the backoff delay. */
    const scheduleRetry = () => {
      if (cancelled || retryTimerRef.current !== null) return;
      hostOffline = true;
      manifestCtrl?.abort();
      abortListDownloads();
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

    /** Start downloading missing file lists, up to the limit. */
    const loadLists = () => {
      const missing = current.filter((m) => !listsRef.current.has(m.pkgId));
      // Not on the manifest alone: a list that keeps failing must still back off.
      if (missing.length === 0) failedAttemptsRef.current = 0;
      for (const m of missing) {
        if (listDownloads.size >= MAX_LIST_DOWNLOADS) return;
        if (!listDownloads.has(m.pkgId)) void loadList(m);
      }
    };

    const loadList = async ({ pkgId, fileId, pckName }: RemoteSlotMeta) => {
      const listCtrl = new AbortController();
      const { signal } = listCtrl;
      listDownloads.set(pkgId, { fileId, ctrl: listCtrl });
      try {
        const data = await trackList(String(pkgId), () =>
          fetchRelay(
            relayUrl,
            roomCode,
            PCK_OP_FILE_LIST,
            { pkgId: String(pkgId) },
            { signal, guestId },
          ),
        );
        if (signal.aborted) return;
        listDownloads.delete(pkgId);
        const raw = parseJson(new TextDecoder().decode(data));
        if (!isValidFileList(raw)) {
          failInvalid(`Received invalid file list of ${pckName} from host.`);
          return;
        }
        updateLists(new Map(listsRef.current).set(pkgId, toLoadedList(fileId, raw)));
        loadLists();
      } catch (err) {
        if (signal.aborted) return;
        listDownloads.delete(pkgId);
        if (err instanceof RelayOfflineError) {
          // Either the host is gone or it just closed this package; the manifest tells which.
          void loadManifest();
          return;
        }
        setError(err instanceof Error ? err.message : String(err));
        scheduleRetry();
      }
    };

    /** Show the manifest's packages, keeping the file lists that are still valid. */
    const applyPackages = (next: RemoteSlotMeta[]) => {
      current = next;
      const kept = new Map<number, LoadedList>();
      for (const { pkgId, fileId, fileList } of next) {
        const known = listsRef.current.get(pkgId);
        if (known?.fileId === fileId) kept.set(pkgId, known);
        else if (fileList) kept.set(pkgId, toLoadedList(fileId, fileList));
      }
      for (const [pkgId, d] of listDownloads) {
        if (next.some((m) => m.pkgId === pkgId && m.fileId === d.fileId)) continue;
        d.ctrl.abort();
        listDownloads.delete(pkgId);
      }
      setPackages(next);
      updateLists(kept);
      loadLists();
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
        const res = await fetchRelay(relayUrl, roomCode, PCK_OP_MANIFEST, MANIFEST_WITHOUT_LISTS, {
          signal: thisCtrl.signal,
          guestId,
        });
        const raw = parseJson(await res.text());
        if (cancelled || hostOffline || thisCtrl.signal.aborted || loadId < appliedLoadId) return;
        if (!isValidPckManifest(raw)) {
          failInvalid('Received invalid manifest from host.');
          return;
        }
        appliedLoadId = loadId;
        setRetry(null);
        setManifestReceived(true);
        setIndexingEnabled(raw.indexingEnabled ?? false);
        setRevision(raw.revision ?? 0);
        setConnectionState('connected');
        setError(null);
        applyPackages(raw.slots);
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
    }, { guestId, guestName });
    unsubscribeRef.current = unsubscribe;

    return () => {
      cancelled = true;
      clearRetryTimer();
      manifestCtrl?.abort();
      ctrl.abort();
      abortRef.current = null;
      stopEvents();
    };
  }, [roomCode, relayUrl, attempt, clearRetryTimer, guestId, guestName, trackList, updateLists]);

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

  let join: JoinState = { stage: streamOpen ? 'host' : 'relay' };
  if (connectionState === 'connected') {
    const { active } = listTransfers;
    join = {
      stage: 'lists',
      received: active.reduce((n, t) => n + t.received, 0),
      size: active.reduce<number | null>(
        (n, t) => (n === null || t.size === null ? null : n + t.size),
        0,
      ),
    };
  }

  return {
    packages,
    slots,
    loadingEntries,
    manifestReceived,
    indexingEnabled,
    revision,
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
