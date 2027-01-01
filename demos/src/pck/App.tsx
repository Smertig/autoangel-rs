import { Suspense, lazy, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';
import { resolveCDN } from '../cdn';
import { initWasm } from '../wasm';
import type { AutoangelModule } from '../types/autoangel';
import { classifyMultiPackageDrop, getExtension, type PackageDrop } from '@shared/util/files';
import { findFormat } from '@shared/formats/registry';
import type { PackageView } from '@shared/package';
import type { StatePorts } from '@shared/formats/types';
import type { PickedItem } from '@shared/hooks/useFileDrop';
import { AgentButton } from '@shared/agent/AgentButton';
import { NavBar } from '@shared/components/NavBar';
import { ErrorBanner } from '@shared/components/ErrorBanner';
import { ResizableSplit } from '@shared/components/ResizableSplit';
import { FileTree, type TreeFile, type TreeNode } from '@shared/components/FileTree';
import { KeysPanel, type KeyConfig } from '@shared/components/KeysPanel';
import { SourceLink } from '@shared/components/SourceLink';
import { clearHoverCache } from '@shared/components/hover-preview/hoverState';
import { SharePanel } from '@shared/share/SharePanel';
import { useNow } from '@shared/hooks/useNow';
import {
  clearShareCodeFromHash,
  parseGuestNameFromHash,
  parseShareCodeFromHash,
} from '@shared/share/hash';
import { RELAY_BASE_URL } from '@shared/share/relay';
import { useShareHost } from '@shared/share/useShareHost';
import { Breadcrumb } from './components/Breadcrumb';
import { PackageChipRow } from './components/PackageChipRow';
import { EmptyState } from './components/EmptyState';
import { RecentEntries } from './components/RecentEntries';
import type { TaggedTreeFile } from './merge-tree';
import { usePackageSlots, type PackageSlot } from './usePackageSlots';
import { usePackageView } from './usePackageView';
import { usePckAgentTools } from './usePckAgentTools';
import { usePckDebugHandle } from './usePckDebugHandle';
import { createPckRelayHandler, type PckShareIndex } from './share/host';
import { JoinProgress } from './components/JoinProgress';
import { TransferIndicator } from './components/TransferIndicator';
import { useRemoteNotices } from './share/useRemoteNotices';
import { useRemoteRefs } from './share/useRemoteRefs';
import { ToastStack } from '@shared/components/Toasts';
import {
  useRemotePackageSlots,
  type RemoteConnectionState,
  type RemoteRetryState,
} from './share/useRemotePackageSlots';
import { useFileIndex, type IndexedSlot } from './index/useFileIndex';
import { clearAllCachedSlotIndexes } from './index/idb';
import { RefsPanel } from './components/RefsPanel';
import {
  IndexerProgressStrip,
  IndexerStatus,
} from './components/IndexerStatus';
import { normalizePath } from '@shared/util/path';
import { useSessions } from './history/useSessions';
import {
  fileFingerprint,
  sessionIdFromFileIds,
  type RecentEntry,
  type Session,
  type SessionFile,
} from './history/types';
import styles from './App.module.css';

const FilePreview = lazy(() =>
  import('./components/FilePreview').then((m) => ({ default: m.FilePreview })),
);

const cdn = resolveCDN();

interface SelectedFile {
  pkgId: number;
  path: string;
}

/** Shared hook initializing main-thread WASM decoders for `FilePreview`. */
function useMainWasm() {
  const wasmRef = useRef<AutoangelModule | null>(null);
  const [status, setStatus] = useState<string | null>('Loading WASM…');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    initWasm(cdn)
      .then((mod) => {
        if (!active) return;
        wasmRef.current = mod;
        setStatus(null);
      })
      .catch((e: unknown) => {
        if (!active) return;
        setError(`Failed to load WASM: ${e instanceof Error ? e.message : String(e)}`);
        setStatus('Error loading WASM.');
      });
    return () => { active = false; };
  }, []);

  return { wasmRef, status, error, setError };
}

interface PckWorkspaceProps {
  slots: PackageSlot[];
  loadingCount: number;
  mergedTree: TreeNode;
  slotLookup: Map<number, PackageSlot>;
  pkg: PackageView;
  wasm: AutoangelModule | null;
  selectedFile: SelectedFile | null;
  onSelectFile: (file: TreeFile) => void;
  onNavigateToFile: (path: string) => void;
  onResetSelection: () => void;
  previewRef: RefObject<HTMLDivElement | null>;
  viewerStatePorts?: StatePorts;
  sidebarFooter?: ReactNode;
  rightPanel?: ReactNode;
  footerExtra?: ReactNode;
  footerLeftExtra?: ReactNode;
  footerProgress?: ReactNode;
}

function PckWorkspace({
  slots,
  loadingCount,
  mergedTree,
  slotLookup,
  pkg,
  wasm,
  selectedFile,
  onSelectFile,
  onNavigateToFile,
  onResetSelection,
  previewRef,
  viewerStatePorts,
  sidebarFooter,
  rightPanel,
  footerExtra,
  footerLeftExtra,
  footerProgress,
}: PckWorkspaceProps) {
  const [filterText, setFilterText] = useState('');
  const deferredFilter = useDeferredValue(filterText);
  const isFiltering = filterText !== deferredFilter;
  const filterInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.matches('input, select, textarea')) {
        if (e.key === 'Escape') {
          target.blur();
          e.preventDefault();
        }
        return;
      }
      if (e.key === '/') {
        e.preventDefault();
        filterInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setFilterText('');
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  const selectedParts = useMemo(
    () => (selectedFile ? selectedFile.path.split('/') : []),
    [selectedFile],
  );
  const selectedSlot = useMemo(
    () => (selectedFile ? slotLookup.get(selectedFile.pkgId) ?? null : null),
    [slotLookup, selectedFile],
  );

  const fileRowStyle = useCallback(
    (file: TreeFile): CSSProperties | undefined => {
      if (slots.length < 2) return undefined;
      const pkgIndex = (file as TaggedTreeFile).pkgIndex;
      const slot = slotLookup.get(pkgIndex);
      return slot ? { borderLeft: `2px solid ${slot.color}` } : undefined;
    },
    [slots.length, slotLookup],
  );

  const renderFileBadge = useCallback(
    (file: TreeFile) => {
      const tagged = file as TaggedTreeFile;
      if (!tagged.duplicate) return null;
      const slot = slotLookup.get(tagged.pkgIndex);
      if (!slot) return null;
      return <span className={styles.dupSuffix}>{slot.stem}.pck</span>;
    },
    [slotLookup],
  );

  const totalFiles = useMemo(() => slots.reduce((n, s) => n + s.fileCount, 0), [slots]);
  const commonVersion = useMemo(() => {
    if (slots.length === 0) return null;
    const first = slots[0].version;
    return slots.every((s) => s.version === first) ? first : null;
  }, [slots]);

  const previewPane = (
    <>
      <Breadcrumb
        parts={selectedParts}
        onReset={onResetSelection}
        packageLabel={selectedSlot ? `${selectedSlot.stem}.pck` : undefined}
        packageColor={selectedSlot?.color}
      />
      <div ref={previewRef} className={styles.previewArea}>
        {selectedFile && wasm ? (
          <Suspense fallback={<div className={styles.placeholder}>Loading preview&hellip;</div>}>
            <FilePreview
              path={selectedFile.path}
              pkg={pkg}
              wasm={wasm}
              onNavigateToFile={onNavigateToFile}
              state={viewerStatePorts}
            />
          </Suspense>
        ) : (
          <div className={styles.placeholder}>Select a file to preview</div>
        )}
      </div>
    </>
  );

  return (
    <>
      <ResizableSplit
        side="left"
        initialWidth={300}
        minWidth={180}
        panel={
          <div className={styles.sidebarInner}>
            <div className={styles.sidebarControls} data-filtering={isFiltering || undefined}>
              <input
                ref={filterInputRef}
                type="text"
                className={styles.filterInput}
                placeholder="Filter files... (/)"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setFilterText('');
                    e.currentTarget.blur();
                  }
                }}
              />
            </div>
            <div className={styles.treeScroll}>
              <FileTree
                root={mergedTree}
                selectedPath={selectedFile?.path ?? null}
                filterText={filterText}
                onSelectFile={onSelectFile}
                renderFileBadge={renderFileBadge}
                fileRowStyle={fileRowStyle}
                suppressRootAutoExpand={slots.length + loadingCount > 1}
              />
            </div>
            {sidebarFooter}
          </div>
        }
      >
        {rightPanel ? (
          <ResizableSplit
            side="right"
            initialWidth={320}
            minWidth={220}
            panel={rightPanel}
          >
            {previewPane}
          </ResizableSplit>
        ) : (
          previewPane
        )}
      </ResizableSplit>

      <footer className={styles.statusBar}>
        {footerProgress}
        <span>
          {slots.length} {slots.length === 1 ? 'package' : 'packages'} · {totalFiles} files
          {commonVersion !== null && ` · v0x${commonVersion.toString(16).toUpperCase()}`}
          {footerLeftExtra}
        </span>
        {footerExtra}
      </footer>
    </>
  );
}

// --- Local host mode ---

function LocalPckApp() {
  const { wasmRef, status, error, setError } = useMainWasm();
  const [selectedFile, setSelectedFile] = useState<SelectedFile | null>(null);
  const [customKeys, setCustomKeys] = useState<KeyConfig | null>(null);
  const [pendingSelection, setPendingSelection] = useState<RecentEntry | null>(null);

  const {
    slots, loadingEntries, loadPackages, removeSlot, replaceSlot, getFile,
    getSlotInputs,
  } = usePackageSlots(cdn);

  const sessionsApi = useSessions();

  // Clear selection if its owning slot was removed
  useEffect(() => {
    if (selectedFile && !slots.some((s) => s.pkgId === selectedFile.pkgId)) {
      setSelectedFile(null);
    }
  }, [slots, selectedFile]);

  const selectedPkgId = selectedFile?.pkgId ?? null;
  useEffect(() => {
    clearHoverCache();
  }, [selectedPkgId]);

  const { mergedTree, slotLookup, pathIndex, pkg, viewFrom, getReadIdleTime } = usePackageView(slots, selectedPkgId, getFile);
  const debugHandle = usePckDebugHandle('local', slots, getFile);

  // HTTP relay share host
  const slotsRef = useRef(slots);
  slotsRef.current = slots;
  // Filled in once the file index exists below; `null` while indexing is off.
  const shareIndexRef = useRef<PckShareIndex | null>(null);
  const shareHandler = useMemo(
    () => createPckRelayHandler(() => slotsRef.current, getFile, () => shareIndexRef.current),
    [getFile],
  );

  const sharedPackageNames = useMemo(() => slots.map((s) => s.pckName), [slots]);
  const share = useShareHost({
    relayUrl: RELAY_BASE_URL,
    handler: shareHandler,
  });


  // Handle file drop / picker
  const handleDrop = useCallback(
    async (items: PickedItem[]) => {
      const files = items.map((it) => it.file);
      const handleByName = new Map<string, FileSystemFileHandle>();
      for (const it of items) {
        if (it.handle) handleByName.set(it.file.name.toLowerCase(), it.handle);
      }

      const result = classifyMultiPackageDrop(files);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (result.packages.length === 0) {
        setError('No .pck file found.');
        return;
      }

      const stemToPkgId = new Map(slots.map((s) => [s.stem, s.pkgId]));
      const replacements: Array<{ pkgId: number; drop: PackageDrop }> = [];
      const additions: PackageDrop[] = [];
      for (const drop of result.packages) {
        const existing = stemToPkgId.get(drop.stem);
        if (existing !== undefined) replacements.push({ pkgId: existing, drop });
        else additions.push(drop);
      }

      const errors: string[] = [];
      const succeeded: PackageDrop[] = [];
      await Promise.all([
        ...replacements.map((r) =>
          replaceSlot(r.pkgId, r.drop, customKeys)
            .then(() => { succeeded.push(r.drop); })
            .catch((e: unknown) => { errors.push(e instanceof Error ? e.message : String(e)); }),
        ),
        additions.length > 0
          ? loadPackages(additions, customKeys)
              .then(() => { succeeded.push(...additions); })
              .catch((e: unknown) => { errors.push(e instanceof Error ? e.message : String(e)); })
          : Promise.resolve(),
      ]);

      for (const drop of succeeded) {
        const allParts = [drop.pck, ...drop.pkxFiles].map((f) =>
          handleByName.get(f.name.toLowerCase()),
        );
        if (!allParts.every((h): h is FileSystemFileHandle => Boolean(h))) continue;
        void sessionsApi.saveHandles(
          fileFingerprint(drop.pck),
          allParts as FileSystemFileHandle[],
        );
      }

      setError(errors.length > 0 ? errors.join('; ') : null);
    },
    [slots, loadPackages, replaceSlot, customKeys, sessionsApi, setError],
  );

  // Persist sessions only when loading has settled.
  const { upsertCurrent } = sessionsApi;
  const currentSessionFiles = useMemo<SessionFile[]>(
    () => slots.map(({ fileId, pckName, pckSize }) => ({ fileId, pckName, pckSize })),
    [slots],
  );
  const isStable = loadingEntries.length === 0;
  useEffect(() => {
    if (!isStable) return;
    upsertCurrent(currentSessionFiles);
  }, [currentSessionFiles, isStable, upsertCurrent]);

  const currentSessionId = useMemo(
    () => sessionIdFromFileIds(currentSessionFiles.map((f) => f.fileId)),
    [currentSessionFiles],
  );

  const currentRecentEntries = useMemo<RecentEntry[]>(() => {
    if (!currentSessionId) return [];
    const current = sessionsApi.sessions.find((s) => s.id === currentSessionId);
    return current?.recentEntries ?? [];
  }, [sessionsApi.sessions, currentSessionId]);

  const handleOpenSession = useCallback(
    async (session: Session) => {
      const { items, failed, pendingSelection: nextPending } = await sessionsApi.openSession(session);
      setPendingSelection(nextPending);
      if (items.length > 0) await handleDrop(items);
      if (failed.length > 0) {
        const verb = items.length > 0 ? 'restored partially' : 'couldn\u2019t auto-restore';
        setError(
          `Session ${verb}: ${failed.map((f) => f.pckName).join(', ')} need a fresh drop (no stored handle, or permission denied).`,
        );
      }
    },
    [sessionsApi, handleDrop, setError],
  );

  useEffect(() => {
    if (!pendingSelection || !isStable || slots.length === 0) return;
    const bucket = pathIndex.get(normalizePath(pendingSelection.path));
    const slotForPck = slots.find(
      (s) => `${s.stem}.pck`.toLowerCase() === pendingSelection.pckName.toLowerCase(),
    );
    const hit =
      (slotForPck && bucket?.find((e) => e.pkgId === slotForPck.pkgId)) ?? bucket?.[0] ?? null;
    if (hit) setSelectedFile({ pkgId: hit.pkgId, path: hit.orig });
    setPendingSelection(null);
  }, [pendingSelection, isStable, slots, pathIndex]);

  const openFile = useCallback(
    (file: SelectedFile) => {
      setSelectedFile(file);
      const slot = slotLookup.get(file.pkgId);
      if (slot) {
        sessionsApi.recordExplored(currentSessionId, {
          pckName: `${slot.stem}.pck`,
          path: file.path,
          at: Date.now(),
        });
      }
    },
    [sessionsApi, currentSessionId, slotLookup],
  );

  const handleSelectFile = useCallback(
    (file: TreeFile) => openFile({ pkgId: (file as TaggedTreeFile).pkgIndex, path: file.fullPath }),
    [openFile],
  );

  const previewRef = useRef<HTMLDivElement>(null);
  const agentTools = usePckAgentTools({
    handle: debugHandle, slots, openFile: selectedFile, onOpenFile: openFile, viewFrom, getReadIdleTime, wasmRef, previewRef,
  });

  const handleSelectRecent = useCallback(
    (target: { pkgId: number; path: string }) => {
      setSelectedFile(target);
      const slot = slotLookup.get(target.pkgId);
      if (slot) {
        sessionsApi.recordTouched(currentSessionId, {
          pckName: `${slot.stem}.pck`,
          path: target.path,
          at: Date.now(),
        });
      }
    },
    [sessionsApi, currentSessionId, slotLookup],
  );

  const handleNavigateToFile = useCallback(
    (path: string) => {
      const bucket = pathIndex.get(normalizePath(path));
      if (!bucket) return;
      const hit = bucket.find((e) => e.pkgId === selectedPkgId) ?? bucket[0];
      setSelectedFile({ pkgId: hit.pkgId, path: hit.orig });
      const slot = slotLookup.get(hit.pkgId);
      if (slot) {
        sessionsApi.recordExplored(currentSessionId, {
          pckName: `${slot.stem}.pck`,
          path: hit.orig,
          at: Date.now(),
        });
      }
    },
    [pathIndex, selectedPkgId, slotLookup, sessionsApi, currentSessionId],
  );

  const handleReset = useCallback(() => setSelectedFile(null), []);

  const selectedSlot = useMemo(
    () => (selectedPkgId !== null ? slotLookup.get(selectedPkgId) ?? null : null),
    [slotLookup, selectedPkgId],
  );
  const selectedPckName = selectedSlot ? `${selectedSlot.stem}.pck` : null;
  const selectedFormatName = useMemo(
    () => (selectedFile ? findFormat(getExtension(selectedFile.path)).name : null),
    [selectedFile],
  );

  const currentSession = useMemo(
    () => (currentSessionId ? sessionsApi.sessions.find((s) => s.id === currentSessionId) ?? null : null),
    [sessionsApi.sessions, currentSessionId],
  );

  // Cross-reference indexer
  const indexedSlots = useMemo<IndexedSlot[]>(() => {
    const out: IndexedSlot[] = [];
    for (const s of slots) {
      const inputs = getSlotInputs(s.pkgId);
      if (!inputs) continue;
      out.push({
        pkgId: s.pkgId,
        fileId: s.fileId,
        pckFile: inputs.pckFile,
        pkxFiles: inputs.pkxFiles,
        fileList: s.fileList,
      });
    }
    return out;
  }, [slots, getSlotInputs]);

  const indexerPathMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const [k, bucket] of pathIndex) m.set(k, bucket[0].orig);
    return m;
  }, [pathIndex]);

  const indexingEnabled = currentSession?.indexingEnabled ?? false;

  const fileIndex = useFileIndex({
    cdn,
    slots: indexedSlots,
    loading: loadingEntries.length,
    mergedPathIndex: indexerPathMap,
    enabled: indexingEnabled,
  });
  shareIndexRef.current = indexingEnabled ? fileIndex : null;

  useEffect(() => {
    if (share.status !== 'active') return;
    share.notifyManifestChanged();
  }, [share.status, share.notifyManifestChanged, slots, indexingEnabled]);

  const handleEnableIndexing = useCallback(() => {
    if (!currentSessionId) return;
    sessionsApi.setIndexingEnabled(currentSessionId, true);
  }, [sessionsApi, currentSessionId]);

  const handleDisableIndexing = useCallback(() => {
    if (!currentSessionId) return;
    sessionsApi.setIndexingEnabled(currentSessionId, false);
  }, [sessionsApi, currentSessionId]);

  const handleClearIndexCache = useCallback(() => {
    if (currentSessionId) {
      sessionsApi.setIndexingEnabled(currentSessionId, false);
    }
    void clearAllCachedSlotIndexes();
  }, [sessionsApi, currentSessionId]);

  const selectedKey = selectedFile ? normalizePath(selectedFile.path) : null;
  const outgoingRefs = useMemo(
    () => (selectedKey ? fileIndex.getOutgoing(selectedKey) : []),
    [fileIndex, selectedKey],
  );
  const incomingRefs = useMemo(
    () => (selectedKey ? fileIndex.getIncoming(selectedKey) : []),
    [fileIndex, selectedKey],
  );

  const viewerStatePorts = useMemo<StatePorts | undefined>(() => {
    if (!selectedFile || !selectedPckName || !selectedFormatName || !currentSessionId) return undefined;
    return {
      initialEntryState: currentRecentEntries.find(
        (e) => e.pckName === selectedPckName && e.path === selectedFile.path,
      )?.state,
      initialFormatState: currentSession?.formatStates?.[selectedFormatName],
      onEntryStateChange: (state) =>
        sessionsApi.recordEntryState(
          currentSessionId,
          { pckName: selectedPckName, path: selectedFile.path },
          state,
        ),
      onFormatStateChange: (state) =>
        sessionsApi.recordFormatState(currentSessionId, selectedFormatName, state),
    };
  }, [
    sessionsApi, currentSessionId, currentSession, currentRecentEntries,
    selectedFile, selectedPckName, selectedFormatName,
  ]);

  return (
    <div className={styles.appContainer}>
      <NavBar active="pck" />
      <header className={styles.header}>
        <PackageChipRow
          slots={slots}
          loadingEntries={loadingEntries}
          onRemove={removeSlot}
          onDrop={handleDrop}
          getIndexDetails={fileIndex.getSlotDetails}
        />

        {status !== null && <span className={styles.status}>{status}</span>}

        <KeysPanel onKeysChange={setCustomKeys} />

        <SharePanel
          share={share}
          canStart={slots.length > 0 && Boolean(RELAY_BASE_URL)}
          disabledHint={
            RELAY_BASE_URL
              ? 'Open a package first to share.'
              : 'Relay server URL is not configured (VITE_RELAY_URL).'
          }
          sharedItems={sharedPackageNames}
          sharedItemsTitle="Shared packages"
        />

        <AgentButton tools={agentTools} onError={setError} />

        <SourceLink
          href="https://github.com/Smertig/autoangel-rs/tree/master/demos/pck"
          className={styles.sourceLink}
        />
      </header>

      <ErrorBanner message={error} onDismiss={() => setError(null)} />

      {!mergedTree && (
        <EmptyState
          sessions={sessionsApi.sessions}
          loading={sessionsApi.loading}
          onDrop={handleDrop}
          onOpenSession={handleOpenSession}
          onRemoveSession={sessionsApi.removeOne}
          onClearAll={sessionsApi.clearAll}
        />
      )}

      {mergedTree && (
        <PckWorkspace
          slots={slots}
          loadingCount={loadingEntries.length}
          mergedTree={mergedTree}
          slotLookup={slotLookup}
          pkg={pkg}
          wasm={wasmRef.current}
          selectedFile={selectedFile}
          onSelectFile={handleSelectFile}
          onNavigateToFile={handleNavigateToFile}
          onResetSelection={handleReset}
          previewRef={previewRef}
          viewerStatePorts={viewerStatePorts}
          sidebarFooter={
            <RecentEntries
              entries={currentRecentEntries}
              slots={slots}
              selectedPath={selectedFile?.path ?? null}
              selectedPkgId={selectedPkgId}
              onSelect={handleSelectRecent}
            />
          }
          rightPanel={
            indexingEnabled ? (
              <RefsPanel
                outgoing={outgoingRefs}
                incoming={incomingRefs}
                onNavigate={handleNavigateToFile}
                selectedPath={selectedFile?.path ?? null}
                pkg={pkg}
                wasm={wasmRef.current ?? undefined}
              />
            ) : undefined
          }
          footerProgress={<IndexerProgressStrip status={fileIndex.status} />}
          footerExtra={
            <IndexerStatus
              status={fileIndex.status}
              totalEdges={fileIndex.totalEdges}
              indexBytes={fileIndex.indexBytes}
              currentPath={fileIndex.currentPath}
              onEnable={handleEnableIndexing}
              onDisable={handleDisableIndexing}
              onClear={handleClearIndexCache}
            />
          }
        />
      )}
    </div>
  );
}

// --- Read-only remote guest mode ---

function remoteBadgeLabel(
  state: RemoteConnectionState,
  retry: RemoteRetryState | null,
  now: number,
): string {
  switch (state) {
    case 'connecting':
      return 'Connecting…';
    case 'connected':
      return 'Connected (read-only)';
    case 'reconnecting':
      return retry?.nextAt != null
        ? `Reconnecting… next try in ${Math.max(0, Math.ceil((retry.nextAt - now) / 1000))}s`
        : 'Reconnecting…';
    case 'disconnected':
      return 'Disconnected';
    case 'error':
      return 'Connection error';
  }
}

function RemotePckApp({
  roomCode,
  guestName,
  onLeave,
}: {
  roomCode: string;
  guestName: string | null;
  onLeave: () => void;
}) {
  const { wasmRef, status: wasmStatus, error: wasmError, setError: setWasmError } = useMainWasm();
  const [selectedFile, setSelectedFile] = useState<SelectedFile | null>(null);

  const {
    packages, slots, loadingEntries, manifestReceived, indexingEnabled, connectionState, join,
    error: connError, retry, transfers, getFile, getRefs, reconnect,
  } = useRemotePackageSlots(roomCode, RELAY_BASE_URL, guestName);
  const refs = useRemoteRefs(getRefs, selectedFile, indexingEnabled, packages);
  const now = useNow(retry?.nextAt != null);

  useEffect(() => {
    if (selectedFile && !slots.some((s) => s.pkgId === selectedFile.pkgId)) {
      setSelectedFile(null);
    }
  }, [slots, selectedFile]);

  const selectedPkgId = selectedFile?.pkgId ?? null;
  useEffect(() => {
    clearHoverCache();
  }, [selectedPkgId]);

  const { mergedTree, slotLookup, pathIndex, pkg, viewFrom, getReadIdleTime } = usePackageView(slots, selectedPkgId, getFile);
  const debugHandle = usePckDebugHandle('remote', slots, getFile);
  const {
    toasts,
    dismissToast,
    highlighted: highlightedPkgIds,
  } = useRemoteNotices(packages, manifestReceived, connectionState);

  const handleSelectFile = useCallback((file: TreeFile) => {
    const pkgId = (file as TaggedTreeFile).pkgIndex;
    setSelectedFile({ pkgId, path: file.fullPath });
  }, []);

  const previewRef = useRef<HTMLDivElement>(null);
  const agentTools = usePckAgentTools({
    handle: debugHandle, slots, openFile: selectedFile, onOpenFile: setSelectedFile, viewFrom, getReadIdleTime, wasmRef, previewRef,
  });

  const handleNavigateToFile = useCallback(
    (path: string) => {
      const bucket = pathIndex.get(normalizePath(path));
      if (!bucket) return;
      const hit = bucket.find((e) => e.pkgId === selectedPkgId) ?? bucket[0];
      setSelectedFile({ pkgId: hit.pkgId, path: hit.orig });
    },
    [pathIndex, selectedPkgId],
  );

  const handleReset = useCallback(() => setSelectedFile(null), []);

  // A retry shows its steps only once the relay answers: while the host stays offline,
  // the card would otherwise flash on every attempt.
  const joining =
    connectionState === 'connected'
      ? loadingEntries.length > 0
      : !manifestReceived &&
        (connectionState === 'connecting' ||
          (connectionState === 'reconnecting' && retry?.nextAt === null && join.stage !== 'relay'));

  const badgeLabel = remoteBadgeLabel(connectionState, retry, now);

  const bannerError = wasmError ?? connError;

  return (
    <div className={styles.appContainer}>
      <NavBar active="pck" />
      <header className={styles.header}>
        <PackageChipRow
          slots={slots}
          loadingEntries={loadingEntries}
          readOnly
          highlightPkgIds={highlightedPkgIds}
        />

        {wasmStatus !== null && <span className={styles.status}>{wasmStatus}</span>}

        <span className={styles.remoteBadge} data-state={connectionState}>
          {badgeLabel}
        </span>

        <TransferIndicator transfers={transfers} />

        {connectionState !== 'connecting' && connectionState !== 'connected' && (
          <button type="button" className={styles.remoteBtn} onClick={reconnect}>
            {connectionState === 'reconnecting' ? 'Retry now' : 'Reconnect'}
          </button>
        )}

        <button type="button" className={styles.remoteBtn} onClick={onLeave}>
          Leave
        </button>

        <AgentButton tools={agentTools} onError={setWasmError} />

        <SourceLink
          href="https://github.com/Smertig/autoangel-rs/tree/master/demos/pck"
          className={styles.sourceLink}
        />
      </header>

      <ErrorBanner message={bannerError} onDismiss={() => setWasmError(null)} />

      {!mergedTree && (
        <div className={styles.placeholder}>
          {joining ? (
            <JoinProgress join={join} roomCode={roomCode} />
          ) : connectionState === 'reconnecting' ? (
            'Host is unavailable. Reconnecting automatically…'
          ) : connectionState === 'connected' ? (
            'Host has no packages open.'
          ) : (
            'Disconnected from shared session.'
          )}
        </div>
      )}

      {mergedTree && (
        <PckWorkspace
          slots={slots}
          loadingCount={loadingEntries.length}
          mergedTree={mergedTree}
          slotLookup={slotLookup}
          pkg={pkg}
          wasm={wasmRef.current}
          selectedFile={selectedFile}
          onSelectFile={handleSelectFile}
          onNavigateToFile={handleNavigateToFile}
          onResetSelection={handleReset}
          previewRef={previewRef}
          footerLeftExtra=" · Read-only (remote)"
          rightPanel={
            indexingEnabled ? (
              <RefsPanel
                outgoing={refs.outgoing}
                incoming={refs.incoming}
                onNavigate={handleNavigateToFile}
                selectedPath={selectedFile?.path ?? null}
                pkg={pkg}
                wasm={wasmRef.current ?? undefined}
              />
            ) : undefined
          }
          footerExtra={indexingEnabled ? undefined : <IndexerStatus status={{ kind: 'disabled' }} />}
        />
      )}

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

// --- Entry point ---

export function App() {
  const [hash, setHash] = useState(() => window.location.hash);
  const shareCode = parseShareCodeFromHash(hash);

  useEffect(() => {
    const onHashChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleLeave = useCallback(() => {
    clearShareCodeFromHash();
    setHash(window.location.hash);
  }, []);

  if (shareCode) {
    return (
      <RemotePckApp
        key={shareCode}
        roomCode={shareCode}
        guestName={parseGuestNameFromHash(hash)}
        onLeave={handleLeave}
      />
    );
  }
  return <LocalPckApp />;
}
