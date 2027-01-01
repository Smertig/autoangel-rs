import { useMemo, useState } from 'react';
import { useFileDrop } from '@shared/hooks/useFileDrop';
import { PasteIcon } from '@shared/components/ClipboardIcons';
import { EditSteps } from '@shared/edits/EditSteps';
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

/** Steps of the edits, newest first, and the patch they make. */
export function HistoryPanel({
  history, onGoTo, onDownload, onApply, onSave, copied, onPaste,
}: HistoryPanelProps) {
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

  return (
    <section
      className={styles.panel}
      aria-label="Edit history"
      data-over={over || undefined}
      {...dragProps}
    >
      <EditSteps
        history={history}
        original="Original archives"
        describe={(step) => step.files.map((f) => f.path).join('\n')}
        actions={copied && (
          <button
            type="button"
            className={`${styles.button} ${styles.small}`}
            title={`Paste ${copied.name} with the files it uses (${copied.fileCount})`}
            onClick={() => onPaste(copied)}
          >
            <PasteIcon /> Paste
          </button>
        )}
        onGoTo={onGoTo}
      />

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
