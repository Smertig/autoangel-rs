import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { DiffBadge } from '@shared/components/DiffBadge';
import { Modal } from '@shared/components/Modal';
import type { CopiedModel } from '@shared/util/copied-model';
import type { AutoangelModule } from '../../types/autoangel';
import type { PackageSlot } from '../usePackageSlots';
import { findTargets, planPatch, type EditedPackages, type PlannedFile } from './planPatch';
import type { EditsApi } from './useEdits';
import styles from './edits.module.css';

interface ApplyPatchDialogProps {
  file: File;
  /** The copied model that the patch is of, if it is not one chosen by the user. */
  copied?: CopiedModel;
  wasm: AutoangelModule;
  packages: EditedPackages;
  addStep: EditsApi['addStep'];
  onClose: () => void;
}

const TEXT = {
  apply: {
    verb: 'Apply',
    done: 'Applied',
    button: 'Apply to',
    impossible: 'Cannot apply',
    same: 'Already as in the patch',
  },
  paste: {
    verb: 'Paste',
    done: 'Pasted',
    button: 'Paste',
    impossible: 'Cannot paste',
    same: 'The same file is already there',
  },
} as const;

const LETTER = { added: 'A', modified: 'M', deleted: 'D' } as const;

/** More skipped files than this are folded, not to hide the ones that will be changed. */
const MAX_OPEN_SKIPPED = 10;

interface Loaded {
  description: string;
  targets: Map<string, PackageSlot[]>;
  /** `null` until every package is chosen. */
  files: PlannedFile[] | null;
  /** The choice of packages that `files` are for. */
  chosen: ReadonlyMap<string, number>;
}

function FileGroup({ title, hint, files, open, header, children }: {
  title: string;
  hint?: string;
  /** What to show above the files. */
  header?: ReactNode;
  files: PlannedFile[];
  open: boolean;
  /** What to show under the path. */
  children?: (file: PlannedFile) => ReactNode;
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
            <DiffBadge status={f.status}>{LETTER[f.status]}</DiffBadge>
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

/** Files that a copied model lacks. */
function CopyProblem({ title, paths }: { title: string; paths: string[] }) {
  if (paths.length === 0) return null;
  return (
    <details className={styles.patchDescription}>
      <summary>{title} ({paths.length})</summary>
      <pre>{paths.join('\n')}</pre>
    </details>
  );
}

/** Shows what a patch does to the open packages and applies it as one step. */
export function ApplyPatchDialog({ file, copied, wasm, packages, addStep, onClose }: ApplyPatchDialogProps) {
  const text = TEXT[copied ? 'paste' : 'apply'];
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** `pkgId` by root folder, where several packages have it. */
  const [chosen, setChosen] = useState<ReadonlyMap<string, number>>(new Map());
  /** Paths of the conflicts to apply too. */
  const [accepted, setAccepted] = useState<ReadonlySet<string>>(new Set());
  const [applying, setApplying] = useState(false);

  // Nothing can change the packages while the window is open.
  const packagesRef = useRef(packages);
  useEffect(() => {
    const abort = new AbortController();
    void (async () => {
      try {
        const patch = wasm.Patch.parse(new Uint8Array(await file.arrayBuffer()));
        try {
          const targets = findTargets(patch, packagesRef.current);
          const needsChoice = [...targets].some(([root, slots]) => slots.length > 1 && !chosen.has(root));
          const files = needsChoice ? null : await planPatch(
            patch,
            packagesRef.current,
            new Map([...targets].map(([root, slots]) =>
              [root, slots.length > 1 ? slots.find((s) => s.pkgId === chosen.get(root)) : slots[0]])),
            abort.signal,
          );
          if (abort.signal.aborted) return;
          setAccepted(new Set());
          setLoaded({ description: patch.description, targets, files, chosen });
        } finally {
          patch.free();
        }
      } catch (e) {
        if (!abort.signal.aborted) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => abort.abort();
  }, [file, wasm, chosen]);

  const isLoading = loaded?.chosen !== chosen && error === null;
  const files = isLoading ? null : loaded?.files;
  const groups = useMemo(() => {
    const of = (outcome: PlannedFile['outcome']) => files?.filter((f) => f.outcome === outcome) ?? [];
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
  ].filter(([n]) => n !== 0).map(([n, what]) => `${n} ${what}`).join(' \u00b7 ');

  const apply = async () => {
    setApplying(true);
    await addStep(
      `${text.done} ${file.name}${skipped > 0 ? ` \u00b7 ${skipped} skipped` : ''}`,
      applied.flatMap((f) => ('step' in f ? [f.step] : [])),
    );
    // If it failed, the error is on the page.
    onClose();
  };

  const toggle = (path: string) =>
    setAccepted((prev) => {
      const next = new Set(prev);
      if (!next.delete(path)) next.add(path);
      return next;
    });

  const { conflict } = groups;
  const acceptedCount = conflict.filter((f) => accepted.has(f.path)).length;
  const kept = conflict.length - acceptedCount;
  const acceptAll = conflict.length > 1 && (
    <label className={`${styles.patchChoice} ${styles.patchChoiceAll}`}>
      <input
        type="checkbox"
        checked={kept === 0}
        ref={(input) => {
          if (input) input.indeterminate = acceptedCount > 0 && kept > 0;
        }}
        onChange={(e) => setAccepted(new Set(e.target.checked ? conflict.map((f) => f.path) : []))}
      />
      {conflict.every((f) => f.status === 'added') ? 'Replace' : 'Replace or delete'} all {conflict.length} files
    </label>
  );

  return (
    <Modal
      title={`${text.verb} ${file.name}`}
      onClose={onClose}
      testId="apply-patch"
      wide
      actions={
        <>
          <span className={styles.patchSummary}>{files && (summary || 'Nothing to change')}</span>
          <button type="button" className={styles.button} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={`${styles.button} ${styles.primary}`}
            disabled={applied.length === 0 || applying}
            onClick={() => void apply()}
          >
            {`${text.button} ${applied.length} ${applied.length === 1 ? 'file' : 'files'}`}
          </button>
        </>
      }
    >
      {error !== null && <div className={styles.patchError}>{error}</div>}
      {copied && (
        <>
          <CopyProblem title="Not found when the model was copied" paths={copied.missing} />
          <CopyProblem title="Could not be read when copied, may refer to more files" paths={copied.unparsed} />
        </>
      )}
      {!copied && loaded?.description && (
        <details className={styles.patchDescription}>
          <summary>{loaded.description.split('\n')[0]}</summary>
          <pre>{loaded.description}</pre>
        </details>
      )}
      {loaded && [...loaded.targets].map(([root, slots]) => slots.length > 1 && (
        <label key={root} className={styles.patchTarget}>
          {text.verb} {root} to
          <select
            value={chosen.get(root) ?? ''}
            onChange={(e) => setChosen(new Map(chosen).set(root, Number(e.target.value)))}
          >
            <option value="" disabled>Choose a package{'\u2026'}</option>
            {slots.map((s) => <option key={s.pkgId} value={s.pkgId}>{s.pckName}</option>)}
          </select>
        </label>
      ))}
      {isLoading && <div>Comparing with the open packages{'\u2026'}</div>}
      {files?.length === 0 && <div>There are no changes of files in it.</div>}
      {files && files.length > 0 && (
        <div className={styles.patchFiles}>
          <FileGroup
            title="Needs a choice"
            hint="Unchecked files are skipped"
            files={conflict}
            header={acceptAll}
            open
          >
            {({ path, status }) => {
              const choice = status === 'added' ? 'Replace the existing file' : 'Delete, though it differs';
              return (
                <label className={styles.patchChoice}>
                  <input
                    type="checkbox"
                    aria-label={`${choice}: ${path}`}
                    checked={accepted.has(path)}
                    onChange={() => toggle(path)}
                  />
                  {choice}
                </label>
              );
            }}
          </FileGroup>
          <FileGroup
            title={text.impossible}
            files={groups.impossible}
            open={groups.impossible.length <= MAX_OPEN_SKIPPED}
          >
            {(f) => 'reason' in f && <div className={styles.patchError}>{f.reason}</div>}
          </FileGroup>
          <FileGroup title="Ready" files={groups.ready} open />
          <FileGroup title={text.same} files={groups.done} open={false} />
        </div>
      )}
      {copied && kept > 0 && (
        <div className={styles.patchKept}>
          {kept === 1 ? '1 existing file stays as it is' : `${kept} existing files stay as they are`}, so the model
          may look or behave differently.
        </div>
      )}
    </Modal>
  );
}
