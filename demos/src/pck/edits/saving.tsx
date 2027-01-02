import { useEffect, useRef, useState } from 'react';
import { InlineProgress } from '@shared/components/InlineProgress';
import { Modal } from '@shared/components/Modal';
import { formatSize } from '@shared/util/files';
import type { SaveProgress } from './save';
import type { SaveEvent, SaveRequest } from './save-worker';
import styles from './edits.module.css';

export type SavingState =
  | { phase: 'ready' }
  | { phase: 'saving'; progress: SaveProgress | null; cancelling: boolean }
  /** `undeleted` are old files that could not be deleted. */
  | { phase: 'saved'; files: string[][]; undeleted: string[] }
  | { phase: 'failed'; message: string };

const STAGE = {
  reading: 'Reading',
  writing: 'Writing',
  finishing: 'Finishing',
  checking: 'Checking',
  replacing: 'Replacing the old files',
} as const;

/** Writing of files in a worker. */
export function useSaving() {
  const [state, setState] = useState<SavingState>({ phase: 'ready' });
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

  const start = (request: Omit<Extract<SaveRequest, { type: 'save' }>, 'type'>, { afterCrash, onSaved, onCancelled }: {
    /** What to do with the files if the worker stops by itself. */
    afterCrash: string;
    onSaved?: (files: string[][]) => void;
    onCancelled: () => void;
  }) => {
    setState({ phase: 'saving', progress: null, cancelling: false });
    const worker = new Worker(new URL('./save-worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = worker;
    const finish = (next: SavingState) => {
      worker.terminate();
      setState(next);
    };
    worker.onerror = (e) => finish({
      phase: 'failed',
      message: `${e.message || 'Saving has stopped.'}\n${afterCrash}`,
    });
    worker.onmessage = ({ data }: MessageEvent<SaveEvent>) => {
      switch (data.type) {
        case 'progress':
          setState((prev) => (prev.phase === 'saving' ? { ...prev, progress: data } : prev));
          break;
        case 'saved':
          finish({ phase: 'saved', files: data.files, undeleted: data.undeleted });
          onSaved?.(data.files);
          break;
        case 'cancelled':
          onCancelled();
          break;
        case 'error':
          finish({ phase: 'failed', message: data.message });
      }
    };
    worker.postMessage({ type: 'save', ...request } satisfies SaveRequest);
  };

  const cancel = () => {
    workerRef.current!.postMessage({ type: 'cancel' } satisfies SaveRequest);
    setState((prev) => (prev.phase === 'saving' ? { ...prev, cancelling: true } : prev));
  };

  return {
    state,
    start,
    cancel,
    fail: (message: string) => setState({ phase: 'failed', message }),
    reset: () => setState({ phase: 'ready' }),
  };
}

/** Progress of `useSaving`. */
export function SavingWindow({ title, testId, state: { progress, cancelling }, onCancel }: {
  title: string;
  testId: string;
  state: Extract<SavingState, { phase: 'saving' }>;
  onCancel: () => void;
}) {
  const { stage, file, done = 0, total = 0 } = progress ?? { stage: 'reading', file: '' };
  const size = stage === 'writing' ? ` \u00b7 ${formatSize(done)} of ${formatSize(total)}` : '';
  return (
    <Modal
      title={title}
      onClose={() => {}}
      testId={testId}
      wide
      actions={
        <button
          type="button"
          className={styles.button}
          disabled={cancelling || stage === 'replacing'}
          onClick={onCancel}
        >
          {cancelling ? 'Cancelling\u2026' : 'Cancel'}
        </button>
      }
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

/** What to keep of the files that are replaced. */
export interface KeptFiles {
  /** Download a patch that undoes the changes. */
  undo: boolean;
  /** Keep the old files as `.bak`. */
  old: boolean;
}

export function KeptFilesOptions({ value, onChange, undoHint }: {
  value: KeptFiles;
  onChange: (value: KeptFiles) => void;
  undoHint?: string;
}) {
  return (
    <>
      <label className={styles.saveOption}>
        <input type="checkbox" checked={value.undo} onChange={(e) => onChange({ ...value, undo: e.target.checked })} />
        <span>
          Download a .diff that undoes this
          {undoHint && <span className={styles.saveHint}>{undoHint}</span>}
        </span>
      </label>
      <label className={styles.saveOption}>
        <input type="checkbox" checked={value.old} onChange={(e) => onChange({ ...value, old: e.target.checked })} />
        <span>Keep the old files as .bak</span>
      </label>
    </>
  );
}

/** Old files that are left after replacing. */
export function UndeletedFiles({ names }: { names: string[] }) {
  if (names.length === 0) return null;
  return (
    <div className={styles.saveError}>Could not delete the old files, do it yourself: {names.join(', ')}.</div>
  );
}
