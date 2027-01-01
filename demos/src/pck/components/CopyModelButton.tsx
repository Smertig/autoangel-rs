import { useEffect, useRef, useState } from 'react';
import { CopyIcon } from '@shared/components/ClipboardIcons';
import type { DownloadReport } from '@shared/formats/types';
import { useDismiss } from '@shared/hooks/useDismiss';
import type { PackageView } from '@shared/package';
import { MissingFilesList, reportTitle } from './MissingFilesPanel';
import styles from './CopyModelButton.module.css';

/** Copies a model and tells the result in a popover. */
export function CopyModelButton({ copy, pkg }: {
  copy: () => Promise<DownloadReport>;
  pkg: PackageView;
}) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<DownloadReport | { error: string } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  useDismiss(wrapRef, result !== null, () => setResult(null));

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => { isMountedRef.current = false; };
  }, []);

  const handleClick = async () => {
    setBusy(true);
    setResult(null);
    const next = await copy().catch((e: unknown) => ({ error: e instanceof Error ? e.message : String(e) }));
    if (!isMountedRef.current) return;
    setResult(next);
    setBusy(false);
  };

  return (
    <div className={styles.wrap} ref={wrapRef}>
      <button
        type="button"
        className={styles.button}
        title="Copy with all the files it uses, to paste into another client"
        disabled={busy}
        onClick={() => void handleClick()}
      >
        <CopyIcon /> {busy ? 'Copying…' : 'Copy model'}
      </button>
      {result && (
        <div className={styles.popover} role="status" data-testid="copy-result">
          {'error' in result ? (
            <>
              <div className={styles.title}>Could not copy the model</div>
              <div className={styles.error}>{result.error}</div>
            </>
          ) : (
            <>
              <div className={styles.title}>{reportTitle('Copied', result)}</div>
              <div className={styles.hint}>
                Open the packages of another client, here or in another tab. Click <b>Edit</b>, then{' '}
                <b>Paste</b> in the History panel. The copy is kept for a day.
              </div>
              <MissingFilesList report={result} pkg={pkg} />
            </>
          )}
        </div>
      )}
    </div>
  );
}
