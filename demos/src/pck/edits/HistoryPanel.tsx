import { useMemo, useState } from 'react';
import { useFileDrop } from '@shared/hooks/useFileDrop';
import { PasteIcon } from '@shared/components/ClipboardIcons';
import { DiffBadge } from '@shared/components/DiffBadge';
import type { CopiedModel } from '@shared/util/copied-model';
import { countChanges, currentChanges, type EditHistory } from './types';
import styles from './edits.module.css';

interface HistoryPanelProps {
  history: EditHistory;
  onGoTo: (position: number) => void;
  onDownload: () => Promise<void>;
  /** A patch to apply is picked or dropped here. */
  onApply: (patch: File) => void;
  onSave: () => void;
  copied: CopiedModel | null;
  onPaste: (model: CopiedModel) => void;
}

function UndoIcon({ mirrored = false }: { mirrored?: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="12"
      height="12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      transform={mirrored ? 'scale(-1 1)' : undefined}
      aria-hidden="true"
    >
      <path d="M5.5 2.5L2 6l3.5 3.5M2 6h7.5a4 4 0 0 1 0 8H6" />
    </svg>
  );
}

/** Time of a step made today, date of an older one. */
function stepTime(at: number): string {
  const date = new Date(at);
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** Steps of the edits, newest first, and the patch they make. */
export function HistoryPanel({
  history, onGoTo, onDownload, onApply, onSave, copied, onPaste,
}: HistoryPanelProps) {
  const { steps, position } = history;
  const counts = useMemo(() => countChanges(currentChanges(history)), [history]);
  const [downloading, setDownloading] = useState(false);

  const download = async () => {
    setDownloading(true);
    try {
      await onDownload();
    } finally {
      setDownloading(false);
    }
  };

  const { over, dragProps, inputProps, triggerPicker } = useFileDrop({
    onFiles: ([{ file }]) => onApply(file),
    accept: '.diff,.patch',
  });

  const smallButton = `${styles.button} ${styles.small}`;

  return (
    <section
      className={styles.panel}
      aria-label="Edit history"
      data-over={over || undefined}
      {...dragProps}
    >
      <header className={styles.panelHeader}>
        <span className={styles.panelTitle}>History</span>
        {copied && (
          <button
            type="button"
            className={smallButton}
            title={`Paste ${copied.name} with the files it uses (${copied.fileCount})`}
            onClick={() => onPaste(copied)}
          >
            <PasteIcon /> Paste
          </button>
        )}
        <button
          type="button"
          className={smallButton}
          disabled={position === 0}
          onClick={() => onGoTo(position - 1)}
        >
          <UndoIcon /> Undo
        </button>
        <button
          type="button"
          className={smallButton}
          disabled={position === steps.length}
          onClick={() => onGoTo(position + 1)}
        >
          <UndoIcon mirrored /> Redo
        </button>
      </header>

      <ol className={styles.steps} reversed>
        {steps.map((step, i) => (
          <li key={i}>
            <button
              type="button"
              className={i < position ? styles.step : `${styles.step} ${styles.undone}`}
              aria-current={i + 1 === position ? 'step' : undefined}
              title={step.files.map((f) => f.path).join('\n')}
              onClick={() => onGoTo(i + 1)}
            >
              <span className={styles.stepTitle}>{step.byAgent && 'Agent: '}{step.title}</span>
              <span className={styles.stepTime} title={new Date(step.at).toLocaleString()}>
                {stepTime(step.at)}
              </span>
            </button>
          </li>
        )).reverse()}
        <li>
          <button
            type="button"
            className={styles.step}
            aria-current={position === 0 ? 'step' : undefined}
            onClick={() => onGoTo(0)}
          >
            <span className={styles.stepTitle}>Original archives</span>
          </button>
        </li>
      </ol>

      <div className={styles.summary}>
        <div className={styles.summaryCounts}>
          <span>{counts.total} {counts.total === 1 ? 'file' : 'files'} changed</span>
          {counts.modified > 0 && <DiffBadge status="modified">M {counts.modified}</DiffBadge>}
          {counts.added > 0 && <DiffBadge status="added">A {counts.added}</DiffBadge>}
          {counts.deleted > 0 && <DiffBadge status="deleted">D {counts.deleted}</DiffBadge>}
        </div>
        <div className={styles.summaryButtons}>
          <button
            type="button"
            className={styles.button}
            title="Change files as a patch tells. It can also be dropped here."
            onClick={triggerPicker}
          >
            Apply .diff{'\u2026'}
          </button>
          <input {...inputProps} className={styles.fileInput} data-testid="patch-input" />
          <button
            type="button"
            className={styles.button}
            disabled={counts.total === 0 || downloading}
            onClick={() => void download()}
          >
            {downloading ? 'Creating .diff\u2026' : 'Download .diff'}
          </button>
          <button
            type="button"
            className={`${styles.button} ${styles.primary} ${styles.saveButton}`}
            disabled={counts.total === 0}
            onClick={onSave}
          >
            Save packages{'\u2026'}
          </button>
        </div>
      </div>
    </section>
  );
}
