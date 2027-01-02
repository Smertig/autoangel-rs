import { useMemo, useState } from 'react';
import { DiffBadge } from '@shared/components/DiffBadge';
import { FileGroup } from './FileGroup';
import type { PlannedFile } from './planPatch';
import styles from './edits.module.css';

const LETTER = { added: 'A', modified: 'M', deleted: 'D' } as const;

const statusMark = ({ status }: PlannedFile<unknown>) => <DiffBadge status={status}>{LETTER[status]}</DiffBadge>;

/** More skipped files than this are folded, not to hide the ones that will be changed. */
const MAX_OPEN_SKIPPED = 10;

type Outcome<Step, O> = Extract<PlannedFile<Step>, { outcome: O }>;

/** Which files of a patch to apply: the ready ones and the accepted conflicts. */
export function usePatchChoice<Step>(files: readonly PlannedFile<Step>[] | null | undefined) {
  /** Paths of the conflicts to apply too. */
  const [accepted, setAccepted] = useState<ReadonlySet<string>>(new Set());
  const groups = useMemo(() => {
    const of = <O extends PlannedFile['outcome']>(outcome: O) =>
      (files ?? []).filter((f): f is Outcome<Step, O> => f.outcome === outcome);
    return {
      conflict: of('conflict'), impossible: of('impossible'), ready: of('ready'), done: of('done'),
    };
  }, [files]);

  const applied = [...groups.conflict.filter((f) => accepted.has(f.path)), ...groups.ready];
  const skipped = groups.conflict.length + groups.ready.length + groups.impossible.length - applied.length;
  // A file added over another one changes it.
  const added = applied.filter((f) => f.status === 'added' && f.outcome === 'ready').length;
  const deleted = applied.filter((f) => f.status === 'deleted').length;
  const summary = [
    [added, 'added'],
    [applied.length - added - deleted, 'changed'],
    [deleted, 'deleted'],
    [skipped, 'skipped'],
  ].filter(([n]) => n !== 0).map(([n, what]) => `${n} ${what}`).join(' \u00b7 ') || 'Nothing to change';

  return { groups, accepted, setAccepted, applied, skipped, summary };
}

/** What a patch does to every file, with a choice for the conflicts. */
export function PatchFiles<Step>({ choice: { groups, accepted, setAccepted }, impossible, same }: {
  choice: ReturnType<typeof usePatchChoice<Step>>;
  /** Titles of the files that cannot be changed and that are already as after the patch. */
  impossible: string;
  same: string;
}) {
  if (Object.values(groups).every((g) => g.length === 0)) return <div>There are no changes of files in it.</div>;

  const toggle = (path: string) =>
    setAccepted((prev) => {
      const next = new Set(prev);
      if (!next.delete(path)) next.add(path);
      return next;
    });

  const { conflict } = groups;
  const acceptedCount = conflict.filter((f) => accepted.has(f.path)).length;
  const acceptAll = conflict.length > 1 && (
    <label className={`${styles.patchChoice} ${styles.patchChoiceAll}`}>
      <input
        type="checkbox"
        checked={acceptedCount === conflict.length}
        ref={(input) => {
          if (input) input.indeterminate = acceptedCount > 0 && acceptedCount < conflict.length;
        }}
        onChange={(e) => setAccepted(new Set(e.target.checked ? conflict.map((f) => f.path) : []))}
      />
      {conflict.every((f) => f.status === 'added') ? 'Replace' : 'Replace or delete'} all {conflict.length} files
    </label>
  );

  return (
    <div className={styles.patchFiles}>
      <FileGroup
        title="Needs a choice"
        hint="Unchecked files are skipped"
        files={conflict}
        mark={statusMark}
        header={acceptAll}
        open
      >
        {({ path, status }) => {
          const text = status === 'added' ? 'Replace the existing file' : 'Delete, though it differs';
          return (
            <label className={styles.patchChoice}>
              <input
                type="checkbox"
                aria-label={`${text}: ${path}`}
                checked={accepted.has(path)}
                onChange={() => toggle(path)}
              />
              {text}
            </label>
          );
        }}
      </FileGroup>
      <FileGroup
        title={impossible}
        files={groups.impossible}
        mark={statusMark}
        open={groups.impossible.length <= MAX_OPEN_SKIPPED}
      >
        {(f) => <div className={styles.patchError}>{f.reason}</div>}
      </FileGroup>
      <FileGroup title="Ready" files={groups.ready} mark={statusMark} open />
      <FileGroup title={same} files={groups.done} mark={statusMark} open={false} />
    </div>
  );
}

/** The description of a patch, folded to its first line. */
export function PatchDescription({ text }: { text: string | undefined }) {
  if (!text) return null;
  return (
    <details className={styles.patchDescription}>
      <summary>{text.split('\n')[0]}</summary>
      <pre>{text}</pre>
    </details>
  );
}
