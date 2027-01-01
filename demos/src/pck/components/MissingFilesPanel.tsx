import { useMemo } from 'react';
import type { DownloadReport } from '@shared/formats/types';
import type { PackageView } from '@shared/package';
import { groupMissing } from './missingFiles';
import styles from './MissingFilesPanel.module.css';

const plural = (n: number) => `${n} ${n === 1 ? 'file' : 'files'}`;

/** What a downloaded model lacks. Renders nothing when it is complete. */
export function MissingFilesPanel({ report, pkg, onClose }: {
  report: DownloadReport;
  pkg: PackageView;
  onClose: () => void;
}) {
  const { fileCount, missing, unparsed } = report;
  const groups = useMemo(() => groupMissing(missing, pkg), [missing, pkg]);
  if (missing.length === 0 && unparsed.length === 0) return null;

  return (
    <div className={styles.panel} role="status" data-testid="missing-files">
      <button type="button" className={styles.close} aria-label="Dismiss" onClick={onClose}>✕</button>
      <div className={styles.title}>
        Downloaded {plural(fileCount)}{missing.length > 0 && `, ${missing.length} not found`}
      </div>
      {groups.map(({ archive, files }) => (
        <details key={archive ?? ''}>
          <summary>
            {archive ? `${archive} is not open` : 'Not in the open archives'} ({files.length})
          </summary>
          <ul className={styles.list}>
            {files.map(({ candidates, referencedBy }) => (
              <li key={candidates.join('\n')}>
                {candidates[0]}
                {referencedBy.length === 1 ? (
                  <span className={styles.source}> ← {referencedBy[0]}</span>
                ) : (
                  <details className={styles.source}>
                    <summary>← {referencedBy.length} files</summary>
                    <ul className={styles.list}>
                      {referencedBy.map((path) => <li key={path}>{path}</li>)}
                    </ul>
                  </details>
                )}
              </li>
            ))}
          </ul>
        </details>
      ))}
      {unparsed.length > 0 && (
        <details>
          <summary>Could not be read, may refer to more files ({unparsed.length})</summary>
          <ul className={styles.list}>
            {unparsed.map((path) => <li key={path}>{path}</li>)}
          </ul>
        </details>
      )}
    </div>
  );
}
