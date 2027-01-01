import { useEffect, useRef, useState } from 'react';
import { useDismiss } from '@shared/hooks/useDismiss';
import { createPatch } from '@shared/util/create-patch';
import { downloadBlob } from '@shared/util/download';
import { fileStem } from '@shared/util/files';
import type { AutoangelModule } from '../../types/autoangel';
import { DiffStatus, type DiffStatusValue } from '../types';
import styles from '../App.module.css';

export interface PatchSide {
  /** Name of the `.pck` file. */
  name: string;
  getFile: (path: string) => Promise<Uint8Array>;
}

interface DownloadPatchMenuProps {
  /** `null` while it is loading. */
  wasm: AutoangelModule | null;
  /** The sides as they are now. */
  getSides: () => { left: PatchSide; right: PatchSide };
  fileStatus: ReadonlyMap<string, DiffStatusValue>;
  changed: number;
  /** Number of files that are not compared yet. */
  pending: number;
  onError: (message: string) => void;
}

/** Downloads all differences as a patch from one side to the other. */
export function DownloadPatchMenu({
  wasm, getSides, fileStatus, changed, pending, onError,
}: DownloadPatchMenuProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  /** Percent of the files in the patch that is being created. */
  const [progress, setProgress] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  useDismiss(wrapRef, open, () => setOpen(false));
  // Escape only closes the menu: for the page it is the key of a new comparison.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [open]);
  // The packages are replaced after a new comparison is started.
  useEffect(() => () => abortRef.current?.abort(), []);

  const download = async (reverse: boolean) => {
    setOpen(false);
    setProgress(0);
    const abort = new AbortController();
    abortRef.current = abort;
    // Taken once, as the sides can be swapped meanwhile.
    const { left, right } = getSides();
    const [from, to] = reverse ? [right, left] : [left, right];
    const onlyInTo = reverse ? DiffStatus.DELETED : DiffStatus.ADDED;
    const onlyInFrom = reverse ? DiffStatus.ADDED : DiffStatus.DELETED;
    const files = [...fileStatus]
      .filter(([, status]) => status !== DiffStatus.UNCHANGED)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([path, status]) => ({
        path,
        before: status === onlyInTo ? null : () => from.getFile(path),
        after: status === onlyInFrom ? null : () => to.getFile(path),
      }));
    try {
      const patch = await createPatch(wasm!, files, `${from.name} \u2192 ${to.name}`, {
        signal: abort.signal,
        onProgress: (done) => setProgress(Math.floor((done / files.length) * 100)),
      });
      const [a, b] = [fileStem(from.name), fileStem(to.name)];
      const direction = reverse ? 'right-to-left' : 'left-to-right';
      downloadBlob(patch, a === b ? `${a}-${direction}.diff` : `${a}-to-${b}.diff`);
    } catch (e) {
      if (!abort.signal.aborted) {
        onError(`Failed to create the patch: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    setProgress(null);
  };

  const item = (direction: string, from: PatchSide, to: PatchSide, reverse: boolean) => (
    <button type="button" className={styles.patchItem} onClick={() => void download(reverse)}>
      <span>{direction}</span>
      <span className={styles.patchItemNames}>{from.name} &rarr; {to.name}</span>
    </button>
  );

  const { left, right } = getSides();
  return (
    <div ref={wrapRef} className={styles.patchMenuWrap}>
      <button
        type="button"
        className={`${styles.btn} ${styles.btnSmall}`}
        aria-expanded={open}
        disabled={!wasm || pending > 0 || changed === 0 || progress !== null}
        title={pending > 0 ? 'Available when all files are compared' : undefined}
        onClick={() => setOpen(!open)}
      >
        {progress === null ? <>Download .diff &#9662;</> : `Creating .diff\u2026 ${progress}%`}
      </button>
      {open && (
        <div className={styles.patchMenu} data-testid="patch-menu">
          <div className={styles.patchMenuHint}>
            {changed} {changed === 1 ? 'change' : 'changes'}, filters are ignored
          </div>
          {item('Left \u2192 right', left, right, false)}
          {item('Right \u2192 left', right, left, true)}
        </div>
      )}
    </div>
  );
}
