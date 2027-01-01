import { useEffect, useRef, useState } from 'react';
import { InlineProgress } from '@shared/components/InlineProgress';
import { Modal } from '@shared/components/Modal';
import { formatSize } from '@shared/util/files';
import { countLabel } from './EditToggle';
import type { PackageToSave, SaveProgress } from './save';
import type { SaveEvent, SaveRequest } from './save-worker';
import styles from './edits.module.css';

interface SaveDialogProps {
  cdn: string;
  /** The changed packages. */
  packages: PackageToSave[];
  onClose: () => void;
}

type State =
  | { phase: 'ready' }
  | { phase: 'saving'; progress: SaveProgress | null; cancelling: boolean }
  | { phase: 'saved'; folder: string; files: string[] }
  | { phase: 'failed'; message: string };

const STAGE = {
  reading: 'Reading',
  writing: 'Writing',
  finishing: 'Finishing',
  checking: 'Checking',
} as const;

/** E.g. `autoangel-2027-01-01-17-05-12`. */
function folderName(date: Date): string {
  const parts = [
    date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds(),
  ].map((n) => String(n).padStart(2, '0'));
  return ['autoangel', date.getFullYear(), ...parts].join('-');
}

/** Saves edited copies of the packages to a folder on the disk. */
export function SaveDialog({ cdn, packages, onClose }: SaveDialogProps) {
  const [state, setState] = useState<State>({ phase: 'ready' });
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
    let parent: FileSystemDirectoryHandle;
    setIsPicking(true);
    try {
      parent = await window.showDirectoryPicker!({ id: 'pck-save', mode: 'readwrite' });
    } catch (e) {
      // No folder was chosen.
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setState({ phase: 'failed', message: e instanceof Error ? e.message : String(e) });
      return;
    } finally {
      setIsPicking(false);
    }

    const name = folderName(new Date());
    setState({ phase: 'saving', progress: null, cancelling: false });
    const worker = new Worker(new URL('./save-worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = worker;
    const finish = (next: State) => {
      worker.terminate();
      setState(next);
    };
    worker.onerror = (e) => finish({
      phase: 'failed',
      message: `${e.message || 'Saving has stopped.'}\nIf there is a folder ${name}, delete it: its files are not usable.`,
    });
    worker.onmessage = ({ data }: MessageEvent<SaveEvent>) => {
      switch (data.type) {
        case 'progress':
          setState((prev) => (prev.phase === 'saving' ? { ...prev, progress: data } : prev));
          break;
        case 'saved':
          finish({ phase: 'saved', folder: `${parent.name}/${name}`, files: data.files });
          break;
        case 'cancelled':
          onClose();
          break;
        case 'error':
          finish({ phase: 'failed', message: data.message });
      }
    };
    worker.postMessage({ type: 'save', cdn, packages, parent, name } satisfies SaveRequest);
  };

  const cancel = () => {
    workerRef.current!.postMessage({ type: 'cancel' } satisfies SaveRequest);
    setState((prev) => (prev.phase === 'saving' ? { ...prev, cancelling: true } : prev));
  };

  const button = (text: string, onClick: () => void, { primary = false, disabled = false } = {}) => (
    <button
      type="button"
      className={primary ? `${styles.button} ${styles.primary}` : styles.button}
      disabled={disabled || isPicking}
      onClick={onClick}
    >
      {text}
    </button>
  );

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
              {isSupported && button('Choose a folder\u2026', () => void save(), { primary: true })}
            </>
          }
        >
          <ul className={styles.savedPackages}>
            {packages.map(({ pckFile, pkxFiles, changes }) => (
              <li key={pckFile.name}>
                <span>{[pckFile, ...pkxFiles].map((f) => f.name).join(' + ')}</span>
                <span>{countLabel(changes.length)}</span>
                <span>{formatSize([pckFile, ...pkxFiles].reduce((n, f) => n + f.size, 0))}</span>
              </li>
            ))}
          </ul>
          <div className={styles.saveHint}>
            {isSupported
              ? 'Edited copies go to a new folder inside the one you choose. The open packages and the history stay as they are.'
              : 'This browser does not let pages write to a folder. Open the page in Chrome or Edge, or download the changes as a .diff and apply it there.'}
          </div>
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
          actions={button(cancelling ? 'Cancelling\u2026' : 'Cancel', cancel, { disabled: cancelling })}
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
          title="Packages are saved"
          onClose={close}
          testId="save-packages"
          wide
          actions={button('Done', onClose, { primary: true })}
        >
          <div className={styles.savedText}>
            {state.files.join(', ')} in <b>{state.folder}</b>. They open and have {changes}, as expected.
          </div>
          <div className={styles.saveHint}>
            To use them in the game, close it and copy {state.files.length === 1 ? 'the file' : `all ${state.files.length} files`} to the client.
          </div>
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
              {button('Choose a folder\u2026', () => void save(), { primary: true })}
            </>
          }
        >
          <div className={styles.saveError}>{state.message}</div>
          <div className={styles.saveHint}>Your changes are still here, and the open packages were not touched.</div>
        </Modal>
      );
  }
}
