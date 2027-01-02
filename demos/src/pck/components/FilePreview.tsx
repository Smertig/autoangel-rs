import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import type { ReactNode } from 'react';
import type { AutoangelModule } from '../../types/autoangel';
import { LazyBoundary } from '@shared/components/LazyBoundary';
import { findFormat, lazyFormatComponent, type FormatLoader } from '@shared/formats/registry';
import { getExtension } from '@shared/util/files';
import { downloadFile } from '@shared/util/download';
import type { DownloadAction, DownloadReport, FormatDescriptor, StatePorts } from '@shared/formats/types';
import type { PackageView } from '@shared/package';
import { ConvertDialog, type ModelEditing } from '../versions/ConvertDialog';
import { CopyModelButton } from './CopyModelButton';
import { MissingFilesPanel } from './MissingFilesPanel';
import editStyles from '../edits/edits.module.css';
import styles from './FilePreview.module.css';

interface FilePreviewProps {
  path: string;
  pkg: PackageView;
  wasm: AutoangelModule;
  onNavigateToFile?: (path: string) => void;
  /** Persisted-state ports already routed to the correct session/format/entry. */
  state?: StatePorts;
  /** Shown next to the download button. */
  actions?: ReactNode;
  /** Lets models be changed. */
  modelEditing?: ModelEditing;
}

interface DownloadButtonProps {
  actions: DownloadAction[];
  onReport: (report: DownloadReport) => void;
}

function DownloadButton({ actions, onReport }: DownloadButtonProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const groupRef = useRef<HTMLDivElement>(null);

  const handleOutsideClick = useCallback((e: MouseEvent) => {
    if (groupRef.current && !groupRef.current.contains(e.target as Node)) {
      setOpen(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      document.addEventListener('mousedown', handleOutsideClick);
    } else {
      document.removeEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [open, handleOutsideClick]);

  const runAction = useCallback(async (action: DownloadAction) => {
    setOpen(false);
    setBusy(true);
    try {
      const report = await action.onClick();
      if (report) onReport(report);
    } finally {
      setBusy(false);
    }
  }, [onReport]);

  const isSingle = actions.length === 1;
  const label = busy ? '⬇ Collecting…' : (isSingle ? actions[0].label : `${actions[0].label} ▾`);

  const handleClick = useCallback(() => {
    if (busy) return;
    if (isSingle) {
      void runAction(actions[0]);
    } else {
      setOpen((v) => !v);
    }
  }, [busy, isSingle, actions, runAction]);

  return (
    <div className={styles.downloadGroup} ref={groupRef}>
      <button
        className={styles.btnPrimary}
        onClick={handleClick}
        disabled={busy}
      >
        {label}
      </button>
      {!isSingle && open && (
        <div className={styles.downloadMenu}>
          {actions.map((action, i) => (
            <button
              key={i}
              className={styles.downloadMenuItem}
              onClick={() => void runAction(action)}
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function FilePreview({
  path, pkg, wasm, onNavigateToFile, state, actions: extraActions, modelEditing,
}: FilePreviewProps) {
  const ext = getExtension(path);
  const loader = findFormat(ext);

  const Viewer = useMemo(() => lazyFormatComponent(loader, 'Viewer'), [loader]);

  const [loaded, setLoaded] = useState<{ loader: FormatLoader; format: FormatDescriptor } | null>(null);
  useEffect(() => {
    let cancelled = false;
    void loader.load().then((format) => {
      if (!cancelled) setLoaded({ loader, format });
    });
    return () => { cancelled = true; };
  }, [loader]);
  const format = loaded?.loader === loader ? loaded.format : null;

  const context = useMemo(
    () => ({ path, ext, pkg, wasm, onNavigateToFile }),
    [path, ext, pkg, wasm, onNavigateToFile],
  );
  const actions = useMemo<DownloadAction[]>(
    () => format?.downloadActions?.(context)
      ?? [{ label: '⬇ Download', onClick: () => downloadFile(path, pkg) }],
    [format, context, path, pkg],
  );

  // Kept with its file: a download may finish after another one is opened.
  const [download, setDownload] = useState<{ path: string; report: DownloadReport } | null>(null);
  const onReport = useCallback(
    (report: DownloadReport) => setDownload({ path, report }),
    [path],
  );
  const [converting, setConverting] = useState<string | null>(null);
  const report = download?.path === path ? download.report : null;

  return (
    <div className={styles.filePreviewWrapper}>
      <div className={styles.actionsBar}>
        <DownloadButton actions={actions} onReport={onReport} />
        {format?.copy && <CopyModelButton key={path} copy={() => format.copy!(context)} pkg={pkg} />}
        {format?.copy && (
          <button
            type="button"
            className={editStyles.button}
            title="Convert its files to versions that an older client reads"
            onClick={() => setConverting(path)}
          >
            Convert model…
          </button>
        )}
        {extraActions}
      </div>
      {converting === path && (
        <ConvertDialog
          path={path}
          pkg={pkg}
          wasm={wasm}
          editing={modelEditing}
          onClose={() => setConverting(null)}
        />
      )}
      {report && <MissingFilesPanel report={report} pkg={pkg} onClose={() => setDownload(null)} />}
      <div className={styles.previewContent}>
        <LazyBoundary key={loader.name} fallback={<div>Loading…</div>}>
          <Viewer
            path={path}
            ext={ext}
            pkg={pkg}
            wasm={wasm}
            onNavigateToFile={onNavigateToFile}
            state={state}
          />
        </LazyBoundary>
      </div>
    </div>
  );
}
