import { useCallback, useEffect, useRef, useState } from 'react';
import { addStep } from '@shared/edits/history';
import { fileFingerprint } from '../../pck/history/types';
import { loadEdits, saveEdits, type StoredEdits } from './store';
import { NO_HISTORY, type MapHistory, type MapStep } from './types';

export interface MapEditsApi {
  /** The edits are read from the browser, so editing can start. */
  ready: boolean;
  /** Whether the edits are shown and can be changed; otherwise the original map is shown. */
  editing: boolean;
  setEditing: (editing: boolean) => void;
  history: MapHistory;
  /** Adds the step that `make` returns for the steps before it, if any. Returns whether nothing failed. */
  add: (make: (history: MapHistory) => Omit<MapStep, 'at'> | null) => Promise<boolean>;
  /** Undo or redo steps until `position` of them are in effect. */
  goTo: (position: number) => Promise<boolean>;
}

/** Edits of a map, kept in the browser. */
export function useMapEdits(
  /** The `.ecwld` of the map; null when it is not the user's own. */
  file: File | null,
  onError: (message: string) => void,
): MapEditsApi {
  const fileId = file && fileFingerprint(file);
  const [stored, setStored] = useState<StoredEdits | null>(null);
  const storedRef = useRef(stored);
  const [editing, setEditing] = useState(false);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  // One operation at a time: each starts from the result of the previous one, e.g. on a double
  // click on Undo.
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  const enqueue = useCallback((operation: () => Promise<StoredEdits | null>): Promise<boolean> => {
    const result = queueRef.current.then(async () => {
      try {
        storedRef.current = await operation();
        setStored(storedRef.current);
        return true;
      } catch (e) {
        onErrorRef.current(`Edits: ${e instanceof Error ? e.message : String(e)}`);
        return false;
      }
    });
    queueRef.current = result;
    return result;
  }, []);

  useEffect(() => {
    setEditing(false);
    void enqueue(async () => (fileId === null ? null : loadEdits(fileId)));
  }, [fileId, enqueue]);

  const save = useCallback(
    (change: (history: MapHistory) => MapHistory | null) =>
      enqueue(async () => {
        const prev = storedRef.current;
        if (!prev || prev.fileId !== fileId) throw new Error('The map was closed before the change was made.');
        const next = change(prev);
        return next ? saveEdits(prev, next) : prev;
      }),
    [enqueue, fileId],
  );

  const add = useCallback<MapEditsApi['add']>((make) => {
    // Ask the browser not to delete the edits when it runs out of space.
    void navigator.storage?.persist?.();
    return save((history) => {
      const step = make(history);
      return step && addStep(history, { at: Date.now(), ...step });
    });
  }, [save]);

  const goTo = useCallback((position: number) => save(({ steps }) => ({ steps, position })), [save]);

  const ready = stored !== null && stored.fileId === fileId;
  return { ready, editing: editing && ready, setEditing, history: ready ? stored : NO_HISTORY, add, goTo };
}
