import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { DiffBadge } from '@shared/components/DiffBadge';
import { getExtension } from '@shared/util/files';
import { basename, dirname, normalizePath } from '@shared/util/path';
import type { PackageSlot } from '../usePackageSlots';
import { newPathError } from './newPath';
import type { FileChange } from './types';
import type { EditsApi } from './useEdits';
import styles from './edits.module.css';

const STATUS_LABEL = { added: 'Added', modified: 'Modified', deleted: 'Deleted' } as const;

interface FileEditActionsProps {
  slot: PackageSlot;
  path: string;
  /** Changed files of the package. */
  changes: ReadonlyMap<string, FileChange> | undefined;
  /** Number of files that refer to this one, as far as known. */
  referrers: number;
  addStep: EditsApi['addStep'];
  onAdded: (path: string) => void;
  onError: (message: string) => void;
}

/** What can be done with the open file while editing. */
export function FileEditActions({
  slot, path, changes, referrers, addStep, onAdded, onError,
}: FileEditActionsProps) {
  const replaceRef = useRef<HTMLInputElement>(null);
  const addRef = useRef<HTMLInputElement>(null);
  const [adding, setAdding] = useState<{ file: File; path: string } | null>(null);

  const status = changes?.get(path)?.status;
  const name = basename(path);
  const ext = getExtension(path);
  const { fileId } = slot;

  const pickWith = (use: (file: File) => void) => (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // So that picking the same file again is noticed.
    e.target.value = '';
    if (file) use(file);
  };

  /** The contents are copied, as the file on the disk may change later. */
  const readCopy = async (file: File): Promise<Blob | null> => {
    try {
      return new Blob([await file.arrayBuffer()]);
    } catch (e) {
      onError(`Failed to read ${file.name}: ${e instanceof Error ? e.message : String(e)}`);
      return null;
    }
  };

  const replace = async (file: File) => {
    if (getExtension(file.name) !== ext) {
      onError(`${name} can only be replaced with a ${ext || 'file without an extension'}.`);
      return;
    }
    const content = await readCopy(file);
    if (!content) return;
    const change = { status: status === 'added' ? 'added' : 'modified', content } as const;
    await addStep(`Replaced ${name}`, [{ fileId, path, change }]);
  };

  const remove = () => {
    if (referrers > 0) {
      const files = referrers === 1 ? '1 file refers' : `${referrers} files refer`;
      if (!window.confirm(`${files} to ${name}. Delete it anyway?`)) return;
    }
    const change = status === 'added' ? null : ({ status: 'deleted' } as const);
    void addStep(`Deleted ${name}`, [{ fileId, path, change }]);
  };

  const revert = () => void addStep(`Reverted ${name}`, [{ fileId, path, change: null }]);

  const addError = adding && newPathError(adding.path, path, slot.fileList);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!adding || addError) return;
    const content = await readCopy(adding.file);
    if (!content) return;
    const newPath = normalizePath(adding.path);
    const isInOriginal = changes?.get(newPath)?.status === 'deleted';
    const change = { status: isInOriginal ? 'modified' : 'added', content } as const;
    setAdding(null);
    if (await addStep(`Added ${basename(newPath)}`, [{ fileId, path: newPath, change }])) {
      onAdded(newPath);
    }
  };

  return (
    <div className={styles.actions} data-testid="file-edit-actions">
      {status !== 'deleted' && (
        <>
          <button type="button" className={styles.button} onClick={() => replaceRef.current?.click()}>
            Replace{'\u2026'}
          </button>
          <button type="button" className={`${styles.button} ${styles.danger}`} onClick={remove}>
            Delete
          </button>
        </>
      )}
      <button type="button" className={styles.button} onClick={() => addRef.current?.click()}>
        Add file{'\u2026'}
      </button>
      <input
        ref={replaceRef}
        type="file"
        accept={ext}
        className={styles.fileInput}
        data-testid="replace-input"
        onChange={pickWith((file) => void replace(file))}
      />
      <input
        ref={addRef}
        type="file"
        className={styles.fileInput}
        data-testid="add-input"
        onChange={pickWith((file) =>
          setAdding({ file, path: dirname(path) + normalizePath(file.name) }))}
      />

      {status && (
        <span className={styles.status}>
          <DiffBadge status={status}>{STATUS_LABEL[status]}</DiffBadge>
          {status !== 'added' && (
            <button type="button" className={styles.button} onClick={revert}>
              Revert to original
            </button>
          )}
        </span>
      )}

      {adding && (
        <form className={styles.addForm} onSubmit={(e) => void add(e)}>
          <label htmlFor="new-file-path">Add as</label>
          <input
            id="new-file-path"
            className={styles.pathInput}
            value={adding.path}
            spellCheck={false}
            autoFocus
            onChange={(e) => setAdding({ ...adding, path: e.target.value })}
          />
          <button
            type="submit"
            className={`${styles.button} ${styles.primary}`}
            disabled={addError !== null}
          >
            Add
          </button>
          <button type="button" className={styles.button} onClick={() => setAdding(null)}>
            Cancel
          </button>
          {addError && <span className={styles.pathError}>{addError}</span>}
        </form>
      )}
    </div>
  );
}
