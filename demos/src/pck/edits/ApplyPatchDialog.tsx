import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Modal } from '@shared/components/Modal';
import type { CopiedModel } from '@shared/util/copied-model';
import type { AutoangelModule } from '../../types/autoangel';
import type { PackageSlot } from '../usePackageSlots';
import { PatchFiles, usePatchChoice } from './PatchFiles';
import { findTargets, planPatch, type EditedPackages, type PlannedFile } from './planPatch';
import type { EditsApi } from './useEdits';
import styles from './edits.module.css';

interface ApplyPatchDialogProps {
  /** What the patch is called. */
  name: string;
  /** `null` while it is not known. */
  file: Blob | Promise<Blob> | null;
  /** The copied model that the patch is of, if it is not one chosen by the user. */
  copied?: CopiedModel;
  /** Shown above the files. */
  header?: ReactNode;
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

interface Loaded {
  description: string;
  targets: Map<string, PackageSlot[]>;
  /** `null` until every package is chosen. */
  files: PlannedFile[] | null;
  /** The patch and the choice of packages that `files` are for. */
  file: Blob | Promise<Blob>;
  chosen: ReadonlyMap<string, number>;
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
export function ApplyPatchDialog({
  name, file, copied, header, wasm, packages, addStep, onClose,
}: ApplyPatchDialogProps) {
  const text = TEXT[copied ? 'paste' : 'apply'];
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** `pkgId` by root folder, where several packages have it. */
  const [chosen, setChosen] = useState<ReadonlyMap<string, number>>(new Map());
  const [applying, setApplying] = useState(false);

  // Nothing can change the packages while the window is open.
  const packagesRef = useRef(packages);
  useEffect(() => {
    if (!file) return;
    setError(null);
    const abort = new AbortController();
    void (async () => {
      try {
        const patch = wasm.Patch.parse(new Uint8Array(await (await file).arrayBuffer()));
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
          setLoaded({ description: patch.description, targets, files, file, chosen });
        } finally {
          patch.free();
        }
      } catch (e) {
        if (!abort.signal.aborted) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => abort.abort();
  }, [file, wasm, chosen]);

  const isLoading = (!loaded || loaded.file !== file || loaded.chosen !== chosen) && error === null;
  const files = isLoading ? null : loaded?.files;
  const choice = usePatchChoice(files);
  const { applied, skipped } = choice;

  const apply = async () => {
    setApplying(true);
    await addStep(
      `${text.done} ${name}${skipped > 0 ? ` \u00b7 ${skipped} skipped` : ''}`,
      applied.map((f) => f.step),
    );
    // If it failed, the error is on the page.
    onClose();
  };

  const kept = choice.groups.conflict.filter((f) => !choice.accepted.has(f.path)).length;

  return (
    <Modal
      title={`${text.verb} ${name}`}
      onClose={onClose}
      testId="apply-patch"
      wide
      actions={
        <>
          <span className={styles.patchSummary}>{files && choice.summary}</span>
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
            onChange={(e) => {
              choice.setAccepted(new Set());
              setChosen(new Map(chosen).set(root, Number(e.target.value)));
            }}
          >
            <option value="" disabled>Choose a package{'\u2026'}</option>
            {slots.map((s) => <option key={s.pkgId} value={s.pkgId}>{s.pckName}</option>)}
          </select>
        </label>
      ))}
      {header}
      {isLoading && <div>Comparing with the open packages{'\u2026'}</div>}
      {files && <PatchFiles choice={choice} impossible={text.impossible} same={text.same} />}
      {copied && kept > 0 && (
        <div className={styles.patchKept}>
          {kept === 1 ? '1 existing file stays as it is' : `${kept} existing files stay as they are`}, so the model
          may look or behave differently.
        </div>
      )}
    </Modal>
  );
}
