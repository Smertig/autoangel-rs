import { lazy, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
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
import { LazyBoundary } from '@shared/components/LazyBoundary';
import { loadPart } from '@shared/util/load-part';
import { ResizableSplit } from '@shared/components/ResizableSplit';
import { FileTree, type TreeFile, type TreeNode } from '@shared/components/FileTree';
import { KeysPanel, type KeyConfig } from '@shared/components/KeysPanel';
import { SourceLink } from '@shared/components/SourceLink';
import { clearHoverCache } from '@shared/components/hover-preview/hoverState';
import { SharePanel } from '@shared/share/SharePanel';
import { useDemoFile } from '@shared/hooks/useDemoFile';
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
import { DEMO_MODEL, DEMO_PACKAGE } from './demo-package';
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
import { useEditedIndex } from './index/useEditedIndex';
import { ApplyPatchDialog } from './edits/ApplyPatchDialog';
import { ClientPatchDialog } from './edits/ClientPatchDialog';
import { PasteDialog } from './versions/PasteDialog';
import { clearSavedVersions, moveSavedVersions } from './versions/saved';
import { modelsUsing } from './versions/modelsUsing';
import type { ModelEditing } from './versions/ConvertDialog';
import { EditToggle } from '@shared/edits/EditToggle';
import { toStepFiles } from './edits/editedPackages';
import { FileEditActions } from './edits/FileEditActions';
import { HistoryPanel } from './edits/HistoryPanel';
import { SaveDialog } from './edits/SaveDialog';
import { PanelTabs } from './edits/PanelTabs';
import { createEditsPatch } from './edits/patch';
import type { PackageToSave } from './edits/save';
import { NO_CHANGES, currentChanges, type Changes } from './edits/types';
import { useCopiedModel } from './edits/useCopiedModel';
import { useEditedPackages } from './edits/useEditedPackages';
import { useEdits, type EditsApi } from './edits/useEdits';
import { DiffBadge } from '@shared/components/DiffBadge';
import { keepCopiedModel, type CopiedModel } from '@shared/util/copied-model';
import { downloadBlob } from '@shared/util/download';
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
  loadPart(import('./components/FilePreview')).then((m) => ({ default: m.FilePreview })),
);

const cdn = resolveCDN();

const AGENT_ABILITIES = 'find, open and download files and take screenshots';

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

const CHANGE_MARK = {
  added: { letter: 'A', color: 'var(--added-text)' },
  modified: { letter: 'M', color: 'var(--modified-text)' },
  deleted: { letter: 'D', color: 'var(--removed-text)' },
} as const;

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
  /** Files to mark as changed. */
  changes?: Changes;
  /** The preview starts anew when it changes. */
  contentRevision?: number;
  /** Shown above the preview, next to the download button. */
  fileActions?: ReactNode;
  modelEditing?: ModelEditing;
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
  changes = NO_CHANGES,
  contentRevision,
  fileActions,
  modelEditing,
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

  const getChange = useCallback(
    (pkgId: number, path: string) => {
      const slot = slotLookup.get(pkgId);
      return slot && changes.get(slot.fileId)?.get(path);
    },
    [slotLookup, changes],
  );

  const fileRowStyle = useCallback(
    (file: TreeFile): CSSProperties | undefined => {
      const pkgIndex = (file as TaggedTreeFile).pkgIndex;
      const slot = slotLookup.get(pkgIndex);
      const change = getChange(pkgIndex, file.fullPath);
      return {
        borderLeft: slots.length > 1 && slot ? `2px solid ${slot.color}` : undefined,
        color: change && CHANGE_MARK[change.status].color,
      };
    },
    [slots.length, slotLookup, getChange],
  );

  const renderFileBadge = useCallback(
    (file: TreeFile) => {
      const tagged = file as TaggedTreeFile;
      const slot = slotLookup.get(tagged.pkgIndex);
      const change = getChange(tagged.pkgIndex, file.fullPath);
      return (
        <>
          {tagged.duplicate && slot && (
            <span className={styles.dupSuffix}>{slot.stem}.pck</span>
          )}
          {change && (
            <DiffBadge status={change.status}>{CHANGE_MARK[change.status].letter}</DiffBadge>
          )}
        </>
      );
    },
    [slotLookup, getChange],
  );

  const totalFiles = useMemo(() => slots.reduce((n, s) => n + s.fileCount, 0), [slots]);
  const commonVersion = useMemo(() => {
    if (slots.length === 0) return null;
    const first = slots[0].version;
    return slots.every((s) => s.version === first) ? first : null;
  }, [slots]);

  const isDeleted =
    selectedFile !== null
    && getChange(selectedFile.pkgId, selectedFile.path)?.status === 'deleted';

  const previewPane = (
    <>
      <Breadcrumb
        parts={selectedParts}
        onReset={onResetSelection}
        packageLabel={selectedSlot ? `${selectedSlot.stem}.pck` : undefined}
        packageColor={selectedSlot?.color}
      />
      <div ref={previewRef} className={styles.previewArea}>
        {isDeleted ? (
          <div className={styles.deletedFile}>
            <div className={styles.deletedFileActions}>{fileActions}</div>
            <div className={styles.placeholder}>This file is deleted</div>
          </div>
        ) : selectedFile && wasm ? (
          <LazyBoundary fallback={<div className={styles.placeholder}>Loading preview&hellip;</div>}>
            <FilePreview
              key={contentRevision}
              path={selectedFile.path}
              pkg={pkg}
              wasm={wasm}
              onNavigateToFile={onNavigateToFile}
              state={viewerStatePorts}
              actions={fileActions}
              modelEditing={modelEditing}
            />
          </LazyBoundary>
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
    slots: originalSlots, loadingEntries, loadPackages, removeSlot, replaceSlot,
    getFile: getOriginalFile, getSlotInputs,
  } = usePackageSlots(cdn);
  const isStable = loadingEntries.length === 0;

  const fileIds = useMemo(() => originalSlots.map((s) => s.fileId), [originalSlots]);
  const edits = useEdits(fileIds, isStable, setError);
  // Everything below sees the edited packages, except for the index, which reads the archives.
  const {
    editedSlots: slots, sharedSlots, getEditedFile: getFile,
  } = useEditedPackages(originalSlots, getOriginalFile, edits.changes);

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
  }, [selectedPkgId, edits.revision]);

  const { mergedTree, slotLookup, pathIndex, pkg, viewFrom, getReadIdleTime } = usePackageView(slots, selectedPkgId, getFile);

  // An added file is gone when its step is undone or the original files are shown.
  useEffect(() => {
    const slot = selectedFile && slotLookup.get(selectedFile.pkgId);
    if (!slot) return;
    const path = normalizePath(selectedFile.path);
    const exists = pathIndex.get(path)?.some((e) => e.pkgId === slot.pkgId)
      || edits.changes.get(slot.fileId)?.has(path);
    if (!exists) setSelectedFile(null);
  }, [selectedFile, slotLookup, pathIndex, edits.changes]);

  const debugHandle = usePckDebugHandle('local', slots, getFile);

  // HTTP relay share host
  const slotsRef = useRef(sharedSlots);
  slotsRef.current = sharedSlots;
  const revisionRef = useRef(edits.revision);
  revisionRef.current = edits.revision;
  // Filled in once the file index exists below; `null` while indexing is off.
  const shareIndexRef = useRef<PckShareIndex | null>(null);
  const shareHandler = useMemo(
    () =>
      createPckRelayHandler(
        () => slotsRef.current,
        getFile,
        () => shareIndexRef.current,
        () => revisionRef.current,
      ),
    [getFile],
  );

  const sharedPackageNames = useMemo(() => slots.map((s) => s.pckName), [slots]);
  const share = useShareHost({
    relayUrl: RELAY_BASE_URL,
    handler: shareHandler,
  });


  const { download: downloadDemo, cancel: cancelDemo, isDownloading: isDemoLoading } = useDemoFile(DEMO_PACKAGE);

  // The user may open something else while a session or the demo data is still being read.
  const openingRef = useRef(0);
  const startOpening = useCallback(() => {
    cancelDemo();
    return ++openingRef.current;
  }, [cancelDemo]);

  // Handle file drop / picker
  const handleDrop = useCallback(
    async (items: PickedItem[]) => {
      startOpening();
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
    [slots, loadPackages, replaceSlot, customKeys, sessionsApi, setError, startOpening],
  );

  const handleLoadDemo = useCallback(async () => {
    startOpening();
    setError(null);
    try {
      const file = await downloadDemo();
      if (!file) return;
      setPendingSelection({ pckName: DEMO_PACKAGE.name, path: DEMO_MODEL, at: Date.now() });
      await handleDrop([{ file }]);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [startOpening, downloadDemo, handleDrop, setError]);

  // Persist sessions only when loading has settled.
  const { upsertCurrent } = sessionsApi;
  const currentSessionFiles = useMemo<SessionFile[]>(
    () => slots.map(({ fileId, pckName, pckSize }) => ({ fileId, pckName, pckSize })),
    [slots],
  );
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
      const opening = startOpening();
      const { items, failed, pendingSelection: nextPending } = await sessionsApi.openSession(session);
      if (opening !== openingRef.current) return;
      setPendingSelection(nextPending);
      if (items.length > 0) await handleDrop(items);
      if (failed.length > 0) {
        const verb = items.length > 0 ? 'restored partially' : 'couldn\u2019t auto-restore';
        setError(
          `Session ${verb}: ${failed.map((f) => f.pckName).join(', ')} need a fresh drop (no stored handle, or permission denied).`,
        );
      }
    },
    [sessionsApi, handleDrop, setError, startOpening],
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
  const [agentMayEdit, setAgentMayEdit] = useState(false);
  const agentTools = usePckAgentTools({
    handle: debugHandle, slots, openFile: selectedFile, onOpenFile: openFile, viewFrom, getReadIdleTime, wasmRef, previewRef,
    edits: { api: edits, allowed: agentMayEdit, originals: { slots: originalSlots, getFile: getOriginalFile } },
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
    for (const s of originalSlots) {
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
  }, [originalSlots, getSlotInputs]);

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
  const { getOutgoing, getIncoming } = useEditedIndex(
    fileIndex,
    edits.changes,
    originalSlots,
    indexerPathMap,
    indexingEnabled ? wasmRef.current : null,
  );
  shareIndexRef.current = indexingEnabled ? { getOutgoing, getIncoming } : null;

  useEffect(() => {
    if (share.status !== 'active') return;
    share.notifyManifestChanged();
  }, [share.status, share.notifyManifestChanged, slots, edits.revision, indexingEnabled]);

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
    () => (selectedKey ? getOutgoing(selectedKey) : []),
    [getOutgoing, selectedKey],
  );
  const incomingRefs = useMemo(
    () => (selectedKey ? getIncoming(selectedKey) : []),
    [getIncoming, selectedKey],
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

  const [packagesToSave, setPackagesToSave] = useState<PackageToSave[] | null>(null);
  const [patchToApply, setPatchToApply] = useState<File | null>(null);
  const [isPatchingClient, setPatchingClient] = useState(false);
  const [modelToPaste, setModelToPaste] = useState<CopiedModel | null>(null);
  const copiedModel = useCopiedModel();

  const addPasteStep: EditsApi['addStep'] = async (title, files) => {
    const isSaved = await edits.addStep(title, files);
    // If this fails, it is only forgotten earlier.
    if (isSaved) void keepCopiedModel().catch(() => {});
    return isSaved;
  };

  const downloadPatch = async (reverse: boolean) => {
    const changes = currentChanges(edits.history);
    const patch = await createEditsPatch(wasmRef.current!, edits.history, (fileId, path) =>
      getOriginalFile(originalSlots.find((s) => s.fileId === fileId)!.pkgId, path), reverse);
    const stems = originalSlots.filter((s) => changes.has(s.fileId)).map((s) => s.stem);
    downloadBlob(patch, `${stems.join('-')}${reverse ? '-undo' : ''}.diff`);
  };

  const handleDownloadPatch = async () => {
    try {
      await downloadPatch(false);
    } catch (e) {
      setError(`Failed to create the patch: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const handleSave = () =>
    setPackagesToSave(originalSlots.flatMap((slot) => {
      const inputs = getSlotInputs(slot.pkgId);
      const ofPackage = edits.changes.get(slot.fileId);
      if (!inputs || !ofPackage) return [];
      const changes = [...ofPackage].map(([path, change]): PackageToSave['changes'][number] =>
        [path, change.status === 'deleted' ? null : change.content]);
      return [{ ...inputs, changes }];
    }));

  /** Open `files` of each package, which have replaced the open ones in `folder`. */
  const handleReplaced = async (
    packages: PackageToSave[],
    folder: FileSystemDirectoryHandle,
    files: string[][],
  ) => {
    const errors: string[] = [];
    await Promise.all(packages.map(async ({ pckFile, keys }, i) => {
      const slot = originalSlots.find((s) => s.fileId === fileFingerprint(pckFile))!;
      try {
        const handles = await Promise.all(files[i].map((name) => folder.getFileHandle(name)));
        const [pck, ...pkxFiles] = await Promise.all(handles.map((h) => h.getFile()));
        await replaceSlot(slot.pkgId, { stem: slot.stem, pck, pkxFiles }, keys);
        moveSavedVersions(slot.fileId, fileFingerprint(pck));
        await sessionsApi.saveHandles(fileFingerprint(pck), handles);
      } catch (e) {
        // Its old files cannot be read any more.
        removeSlot(slot.pkgId);
        errors.push(`${pckFile.name} is replaced, but could not be opened again: ${e instanceof Error ? e.message : String(e)}`);
      }
    }));
    // These were for packages that do not exist any more; the edits are in the new ones.
    await sessionsApi.removeOne(currentSessionId);
    await edits.remove(currentSessionId);
    if (errors.length > 0) setError(errors.join('; '));
  };

  const modelEditing: ModelEditing | undefined = edits.editing ? {
    replaceFiles: (title, files) =>
      edits.addStep(title, toStepFiles(files, { slots, pathIndex, changes: edits.changes }, selectedPkgId)),
    modelsUsing: indexingEnabled ? (path) => modelsUsing(path, getIncoming) : null,
  } : undefined;

  const refsPanel = indexingEnabled && (
    <RefsPanel
      outgoing={outgoingRefs}
      incoming={incomingRefs}
      onNavigate={handleNavigateToFile}
      selectedPath={selectedFile?.path ?? null}
      pkg={pkg}
      wasm={wasmRef.current ?? undefined}
    />
  );
  const historyPanel = edits.editing && (
    <HistoryPanel
      history={edits.history}
      onGoTo={(position) => void edits.goTo(position)}
      onDownload={handleDownloadPatch}
      onApply={setPatchToApply}
      onSave={handleSave}
      copied={copiedModel}
      onPaste={setModelToPaste}
    />
  );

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

        {slots.length > 0 && (
          <EditToggle
            editing={edits.editing}
            onChange={edits.setEditing}
            changed={edits.counts.get(currentSessionId) ?? 0}
            title="Change files and download a patch. The archives stay as they are."
          />
        )}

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

        <AgentButton
          tools={agentTools}
          abilities={AGENT_ABILITIES}
          changes={{ allowed: agentMayEdit, onAllow: setAgentMayEdit }}
          onError={setError}
        />

        <SourceLink
          href="https://github.com/Smertig/autoangel-rs/tree/master/demos/pck"
          className={styles.sourceLink}
        />
      </header>

      <ErrorBanner message={error} onDismiss={() => setError(null)} />

      {packagesToSave && (
        <SaveDialog
          cdn={cdn}
          packages={packagesToSave}
          downloadUndo={() => downloadPatch(true)}
          onReplaced={(folder, files) => handleReplaced(packagesToSave, folder, files)}
          onClose={() => setPackagesToSave(null)}
        />
      )}

      {/* Until all packages are open, the files may seem to be for none of them. */}
      {patchToApply && isStable && wasmRef.current && (
        <ApplyPatchDialog
          name={patchToApply.name}
          file={patchToApply}
          wasm={wasmRef.current}
          packages={{ slots, pathIndex, changes: edits.changes, getFile }}
          addStep={edits.addStep}
          onClose={() => setPatchToApply(null)}
        />
      )}
      {modelToPaste && isStable && wasmRef.current && (
        <PasteDialog
          copied={modelToPaste}
          wasm={wasmRef.current}
          packages={{ slots, pathIndex, changes: edits.changes, getFile }}
          originals={{ slots: originalSlots, getFile: getOriginalFile }}
          addStep={addPasteStep}
          onClose={() => setModelToPaste(null)}
        />
      )}

      {isPatchingClient && wasmRef.current && (
        <ClientPatchDialog
          cdn={cdn}
          wasm={wasmRef.current}
          keys={customKeys}
          onClose={() => setPatchingClient(false)}
        />
      )}

      {!mergedTree && (
        <EmptyState
          sessions={sessionsApi.sessions}
          loading={sessionsApi.loading}
          onDrop={handleDrop}
          isDemoLoading={isDemoLoading}
          onLoadDemo={handleLoadDemo}
          onPatchClient={() => setPatchingClient(true)}
          onOpenSession={handleOpenSession}
          changeCounts={edits.counts}
          onRemoveSession={(id) => {
            void sessionsApi.removeOne(id);
            void edits.remove(id);
          }}
          onClearAll={() => {
            void sessionsApi.clearAll();
            void edits.clear();
            clearSavedVersions();
          }}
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
          changes={edits.changes}
          contentRevision={edits.revision}
          modelEditing={modelEditing}
          fileActions={
            edits.editing && selectedFile && selectedSlot ? (
              <FileEditActions
                key={`${selectedFile.pkgId}:${selectedFile.path}`}
                slot={selectedSlot}
                path={selectedFile.path}
                changes={edits.changes.get(selectedSlot.fileId)}
                referrers={new Set(incomingRefs.map((e) => e.fromPath)).size}
                addStep={edits.addStep}
                onAdded={(path) => openFile({ pkgId: selectedFile.pkgId, path })}
                onError={setError}
              />
            ) : undefined
          }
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
            historyPanel && refsPanel
              ? <PanelTabs tabs={{ History: historyPanel, References: refsPanel }} />
              : historyPanel || refsPanel || undefined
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
    packages, slots, loadingEntries, manifestReceived, indexingEnabled, revision, connectionState, join,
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
  }, [selectedPkgId, revision]);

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

        <AgentButton tools={agentTools} abilities={AGENT_ABILITIES} onError={setWasmError} />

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
          contentRevision={revision}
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
