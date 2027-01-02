import { addStep } from '@shared/edits/history';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isStrictSubset, sessionIdFromFileIds } from '../history/types';
import {
  clearEdits,
  deleteEdits,
  listChangeCounts,
  loadEdits,
  moveEdits,
  saveEdits,
  type StoredEdits,
} from './store';
import {
  NO_CHANGES,
  NO_HISTORY,
  
  currentChanges,
  type Changes,
  type EditHistory,
  type StepFile,
} from './types';

export interface EditsApi {
  /** Whether the edits are shown and can be changed; otherwise the original archives are shown. */
  editing: boolean;
  setEditing: (editing: boolean) => void;
  history: EditHistory;
  /** What is changed in the shown files: nothing while not editing. */
  changes: Changes;
  /** Number of changed files by set of packages; 0 if all steps are undone. */
  counts: ReadonlyMap<string, number>;
  /** Changes with everything that changes the shown contents. */
  revision: number;
  /** Returns whether the step is saved; if not, nothing is changed. */
  addStep: (title: string, files: StepFile[]) => Promise<boolean>;
  /**
   * Starts editing and saves what `make` returns for the history and the packages it is of. No
   * other change is made while it runs. Unlike the others, fails instead of showing the error.
   */
  change: (make: (history: EditHistory, fileIds: readonly string[]) => Promise<EditHistory>) => Promise<void>;
  /** Undo or redo steps until `position` of them are in effect. */
  goTo: (position: number) => Promise<boolean>;
  remove: (setId: string) => Promise<boolean>;
  clear: () => Promise<boolean>;
}

/** Ask the browser not to delete the edits when it runs out of space. */
const askToKeep = () => void navigator.storage?.persist?.();

/** Edits of the open packages, kept in the browser. */
export function useEdits(
  fileIds: readonly string[],
  /** False while packages are being opened, when `fileIds` is not the whole set yet. */
  isStable: boolean,
  onError: (message: string) => void,
): EditsApi {
  const [stored, setStored] = useState<{ fileIds: readonly string[]; edits: StoredEdits | null }>(
    { fileIds: [], edits: null },
  );
  const storedRef = useRef(stored);
  const [editing, setEditing] = useState(false);
  const editingRef = useRef(editing);
  editingRef.current = editing;
  const [counts, setCounts] = useState<ReadonlyMap<string, number>>(new Map());
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  // One operation at a time: each starts from the result of the previous one, e.g. on a double
  // click on Undo.
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  const run = useCallback((operation: () => Promise<void>): Promise<void> => {
    const result = queueRef.current.then(operation);
    // The operation is done even if the counts cannot be read.
    queueRef.current = result
      .then(async () => setCounts(await listChangeCounts()))
      .catch(() => {});
    return result;
  }, []);
  const enqueue = useCallback(async (operation: () => Promise<void>): Promise<boolean> => {
    try {
      await run(operation);
      return true;
    } catch (e) {
      onErrorRef.current(`Edits: ${e instanceof Error ? e.message : String(e)}`);
      return false;
    }
  }, [run]);

  const update = useCallback((fileIds: readonly string[], edits: StoredEdits | null) => {
    storedRef.current = { fileIds, edits };
    setStored(storedRef.current);
  }, []);

  const setId = sessionIdFromFileIds(fileIds);
  const setIdRef = useRef(setId);
  setIdRef.current = setId;
  useEffect(() => {
    if (!isStable) return;
    void enqueue(async () => {
      const prev = storedRef.current;
      const prevSetId = sessionIdFromFileIds(prev.fileIds);
      if (setId === prevSetId) return;
      // Opening one more package while editing continues the same edits.
      const extended = editingRef.current && isStrictSubset(prev.fileIds, fileIds);
      const moved = extended && (prev.edits === null || (await moveEdits(prevSetId, prev.edits, setId)));
      const edits = setId ? await loadEdits(setId) : null;
      // Editing may have been turned on while the first packages were being opened.
      const wasOpen = prev.fileIds.length > 0;
      if (wasOpen && (!moved || (prev.edits === null && edits !== null))) setEditing(false);
      update(fileIds, edits);
    });
    // `setId` stands for `fileIds`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setId, isStable, enqueue, update]);

  const save = useCallback(
    (change: (history: EditHistory) => EditHistory, files: StepFile[] = []) =>
      enqueue(async () => {
        const { fileIds, edits } = storedRef.current;
        // Reading a picked file may take longer than closing its package.
        if (!editingRef.current || files.some((f) => !fileIds.includes(f.fileId))) {
          throw new Error('Editing ended before the change was made.');
        }
        const next = change(edits ?? NO_HISTORY);
        update(fileIds, await saveEdits(sessionIdFromFileIds(fileIds), edits, next));
      }),
    [enqueue, update],
  );

  const change = useCallback<EditsApi['change']>(
    (make) => run(async () => {
      askToKeep();
      const { fileIds, edits } = storedRef.current;
      const next = await make(edits ?? NO_HISTORY, fileIds);
      const editedSetId = sessionIdFromFileIds(fileIds);
      if (setIdRef.current !== editedSetId) {
        throw new Error('The open packages have changed meanwhile. Nothing is changed in them.');
      }
      update(fileIds, await saveEdits(editedSetId, edits, next));
      setEditing(true);
    }),
    [run, update],
  );

  const add = useCallback(
    (title: string, files: StepFile[]) => {
      askToKeep();
      return save((history) => addStep(history, { at: Date.now(), title, files }), files);
    },
    [save],
  );

  const goTo = useCallback(
    (position: number) => save(({ steps }) => ({ steps, position })),
    [save],
  );

  const remove = useCallback((id: string) => enqueue(() => deleteEdits(id)), [enqueue]);
  const clear = useCallback(() => enqueue(clearEdits), [enqueue]);

  const history = stored.edits ?? NO_HISTORY;
  const changes = useMemo(
    () => (editing ? currentChanges(history) : NO_CHANGES),
    [editing, history],
  );

  const revision = editing ? stored.edits?.revision ?? 0 : 0;

  return {
    editing, setEditing, history, changes, revision, counts, addStep: add, change, goTo, remove, clear,
  };
}
