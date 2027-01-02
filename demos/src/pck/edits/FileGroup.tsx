import type { ReactNode } from 'react';
import styles from './edits.module.css';

/** A folding list of files in a window. */
export function FileGroup<T extends { path: string }>({ title, hint, files, open, header, mark, children }: {
  title: string;
  hint?: string;
  files: T[];
  open: boolean;
  /** What to show above the files. */
  header?: ReactNode;
  /** What to show before the path. */
  mark: (file: T) => ReactNode;
  /** What to show under the path. */
  children?: (file: T) => ReactNode;
}) {
  if (files.length === 0) return null;
  return (
    <details className={styles.patchGroup} open={open}>
      <summary>
        {title} ({files.length})
        {hint && <span className={styles.patchHint}>{hint}</span>}
      </summary>
      {header}
      <ul aria-label={title}>
        {files.map((f) => (
          <li key={f.path}>
            {mark(f)}
            <div>
              <div className={styles.patchPath}>{f.path}</div>
              {children?.(f)}
            </div>
          </li>
        ))}
      </ul>
    </details>
  );
}
