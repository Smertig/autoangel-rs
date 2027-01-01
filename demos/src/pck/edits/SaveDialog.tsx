import { useEffect, useRef, useState } from 'react';
import { InlineProgress } from '@shared/components/InlineProgress';
import { Modal } from '@shared/components/Modal';
import { formatSize } from '@shared/util/files';
import { getHandles } from '../history/idb';
import { fileFingerprint } from '../history/types';
import { countLabel } from '@shared/edits/EditToggle';
import { NEW_SUFFIX, OLD_SUFFIX } from './replace';
import type { PackageToSave, SaveProgress } from './save';
import type { SaveEvent, SaveRequest, SaveTarget } from './save-worker';
import styles from './edits.module.css';

interface SaveDialogProps {
  cdn: string;
  /** The changed packages. */
  packages: PackageToSave[];
  /** Download a patch from the edited packages to the original ones. */
  downloadUndo: () => Promise<void>;
  /** The open packages are replaced with `files` of each, which are in `folder`. */
  onReplaced: (folder: FileSystemDirectoryHandle, files: string[][]) => Promise<void>;
  onClose: () => void;
}

type State =
  | { phase: 'ready' }
  | { phase: 'saving'; progress: SaveProgress | null; cancelling: boolean }
  | { phase: 'saved'; folder: string; files: string[]; undeleted: string[] }
  | { phase: 'failed'; message: string };

const STAGE = {
  reading: 'Reading',
  writing: 'Writing',
  finishing: 'Finishing',
  checking: 'Checking',
  replacing: 'Replacing the old files',
} as const;

/** E.g. `autoangel-2027-01-01-17-05-12`. */
function folderName(date: Date): string {
  const parts = [
    date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds(),
  ].map((n) => String(n).padStart(2, '0'));
  return ['autoangel', date.getFullYear(), ...parts].join('-');
}

/** Saves edited packages to a new folder on the disk or in place of the open ones. */
export function SaveDialog({ cdn, packages, downloadUndo, onReplaced, onClose }: SaveDialogProps) {
  const [state, setState] = useState<State>({ phase: 'ready' });
  const [replace, setReplace] = useState(false);
  const [keepOld, setKeepOld] = useState(false);
  const [withUndo, setWithUndo] = useState(true);
  /** The browser asks for a folder and for access to it; the window waits. */
  const [isPicking, setIsPicking] = useState(false);
  const workerRef = useRef<Worker | null>(null);
  useEffect(() => () => workerRef.current?.terminate(), []);

  const isSaving = state.phase === 'saving';
  useEffect(() => {
    if (!isSaving) return;
    // Ask before the tab is closed.
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isSaving]);

  const close = () => {
    if (!isPicking) onClose();
  };

  const save = async () => {
    let folder: FileSystemDirectoryHandle;
    setIsPicking(true);
    try {
      // Known only if the package was opened in a way that gives access to it.
      const [startIn] = replace ? await getHandles(fileFingerprint(packages[0].pckFile)) : [];
      folder = await window.showDirectoryPicker!({
        id: 'pck-save', mode: 'readwrite', ...(startIn && { startIn }),
      });
      if (replace && withUndo) await downloadUndo();
    } catch (e) {
      // No folder was chosen.
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setState({ phase: 'failed', message: e instanceof Error ? e.message : String(e) });
      return;
    } finally {
      setIsPicking(false);
    }

    const name = folderName(new Date());
    const target: SaveTarget = replace
      ? { kind: 'replace', folder, keepOld }
      : { kind: 'new', parent: folder, name };
    setState({ phase: 'saving', progress: null, cancelling: false });
    const worker = new Worker(new URL('./save-worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = worker;
    const finish = (next: State) => {
      worker.terminate();
      setState(next);
    };
    worker.onerror = (e) => finish({
      phase: 'failed',
      message: `${e.message || 'Saving has stopped.'}\n${replace
        ? `Look into the folder: delete files ending in ${NEW_SUFFIX}, and if a package is missing, rename its file ending in ${OLD_SUFFIX} or .bak back.`
        : `If there is a folder ${name}, delete it: its files are not usable.`}`,
    });
    worker.onmessage = ({ data }: MessageEvent<SaveEvent>) => {
      switch (data.type) {
        case 'progress':
          setState((prev) => (prev.phase === 'saving' ? { ...prev, progress: data } : prev));
          break;
        case 'saved':
          finish({
            phase: 'saved',
            folder: replace ? folder.name : `${folder.name}/${name}`,
            files: data.files.flat(),
            undeleted: data.undeleted,
          });
          if (replace) void onReplaced(folder, data.files);
          break;
        case 'cancelled':
          onClose();
          break;
        case 'error':
          finish({ phase: 'failed', message: data.message });
      }
    };
    worker.postMessage({ type: 'save', cdn, packages, target } satisfies SaveRequest);
  };

  const cancel = () => {
    workerRef.current!.postMessage({ type: 'cancel' } satisfies SaveRequest);
    setState((prev) => (prev.phase === 'saving' ? { ...prev, cancelling: true } : prev));
  };

  const button = (text: string, onClick: () => void, { primary = false, danger = false, disabled = false } = {}) => (
    <button
      type="button"
      className={[styles.button, primary && styles.primary, danger && styles.replaceButton].filter(Boolean).join(' ')}
      disabled={disabled || isPicking}
      onClick={onClick}
    >
      {text}
    </button>
  );

  const choice = (value: boolean, title: string, hint: string) => (
    <label className={styles.saveOption}>
      <input type="radio" name="save-target" checked={replace === value} onChange={() => setReplace(value)} />
      <span>
        {title}
        <span className={styles.saveHint}>{hint}</span>
      </span>
    </label>
  );

  const sizeOf = ({ pckFile, pkxFiles }: PackageToSave) =>
    [pckFile, ...pkxFiles].reduce((n, f) => n + f.size, 0);
  const totalSize = packages.reduce((n, p) => n + sizeOf(p), 0);
  const changes = countLabel(packages.reduce((n, p) => n + p.changes.length, 0));

  switch (state.phase) {
    case 'ready': {
      const isSupported = typeof window.showDirectoryPicker === 'function';
      return (
        <Modal
          title="Save packages"
          onClose={close}
          testId="save-packages"
          wide
          actions={
            <>
              {button(isSupported ? 'Cancel' : 'Close', onClose)}
              {isSupported && button(
                replace ? `Replace ${packages.length === 1 ? 'the package' : `${packages.length} packages`}\u2026` : 'Choose a folder\u2026',
                () => void save(),
                { primary: !replace, danger: replace },
              )}
            </>
          }
        >
          <ul className={styles.savedPackages}>
            {packages.map((pkg) => (
              <li key={pkg.pckFile.name}>
                <span>{[pkg.pckFile, ...pkg.pkxFiles].map((f) => f.name).join(' + ')}</span>
                <span>{countLabel(pkg.changes.length)}</span>
                <span>{formatSize(sizeOf(pkg))}</span>
              </li>
            ))}
          </ul>
          {isSupported ? (
            <>
              <div className={styles.saveChoices} role="radiogroup" aria-label="Where to save">
                {choice(false, 'To a new folder', 'The open packages and the history stay as they are.')}
                {choice(true, 'Replace the open packages', 'Nothing is changed until the new files are written and checked.')}
              </div>
              {replace && (
                <>
                  <label className={styles.saveOption}>
                    <input type="checkbox" checked={withUndo} onChange={(e) => setWithUndo(e.target.checked)} />
                    <span>
                      Download a .diff that undoes this
                      <span className={styles.saveHint}>The history starts anew after replacing.</span>
                    </span>
                  </label>
                  <label className={styles.saveOption}>
                    <input type="checkbox" checked={keepOld} onChange={(e) => setKeepOld(e.target.checked)} />
                    <span>Keep the old files as .bak</span>
                  </label>
                  <div className={styles.saveWarning}>
                    Close the game first. {formatSize(totalSize)} of free space is needed.
                    The browser will ask for the folder of the packages.
                  </div>
                </>
              )}
            </>
          ) : (
            <div className={styles.saveHint}>
              This browser does not let pages write to a folder. Open the page in Chrome or Edge, or download the changes as a .diff and apply it there.
            </div>
          )}
        </Modal>
      );
    }
    case 'saving': {
      const { progress, cancelling } = state;
      const { stage, file, done = 0, total = 0 } = progress ?? { stage: 'reading', file: '' };
      const size = stage === 'writing' ? ` \u00b7 ${formatSize(done)} of ${formatSize(total)}` : '';
      return (
        <Modal
          title="Saving packages"
          onClose={() => {}}
          testId="save-packages"
          wide
          actions={button(cancelling ? 'Cancelling\u2026' : 'Cancel', cancel, { disabled: cancelling || stage === 'replacing' })}
        >
          <div className={styles.savedText}>
            <InlineProgress
              key={file}
              text={`${STAGE[stage]} ${file}${size}`}
              progress={stage === 'writing' ? (done / total) * 100 : stage === 'reading' ? 0 : 100}
            />
          </div>
          <div className={styles.saveHint}>Keep this tab open.</div>
        </Modal>
      );
    }
    case 'saved':
      return (
        <Modal
          title={replace ? 'Packages are replaced' : 'Packages are saved'}
          onClose={close}
          testId="save-packages"
          wide
          actions={button('Done', onClose, { primary: true })}
        >
          <div className={styles.savedText}>
            {state.files.join(', ')} in <b>{state.folder}</b>. They open and have {changes}, as expected.
          </div>
          {state.undeleted.length > 0 && (
            <div className={styles.saveError}>Could not delete the old files, do it yourself: {state.undeleted.join(', ')}.</div>
          )}
          {!replace && (
            <div className={styles.saveHint}>
              To use them in the game, close it and copy {state.files.length === 1 ? 'the file' : `all ${state.files.length} files`} to the client.
            </div>
          )}
        </Modal>
      );
    case 'failed':
      return (
        <Modal
          title="Could not save the packages"
          onClose={close}
          testId="save-packages"
          wide
          actions={
            <>
              {button('Close', onClose)}
              {button('Back', () => setState({ phase: 'ready' }), { primary: true })}
            </>
          }
        >
          <div className={styles.saveError}>{state.message}</div>
          <div className={styles.saveHint}>Your changes are still here{replace ? '' : ', and the open packages were not touched'}.</div>
        </Modal>
      );
  }
}
