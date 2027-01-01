/**
 * IndexedDB storage of edits. Not in the database of the history, whose upgrades wipe its sessions:
 * edits cannot be recreated. Stores:
 *   - `edits` — one record per edited set of packages, keyed by a number.
 *   - `steps` — `EditStep`s keyed by [number of the edits, index], so that a new step does not
 *     write the contents of the earlier ones again.
 */

import { closeAndForgetIDB, openIDB, reqAwait, txAwait } from '@shared/util/idb';
import { countChanges, currentChanges, type EditHistory, type EditStep } from './types';

const DB_NAME = 'autoangel-pck-edits';
const EDITS_STORE = 'edits';
const STEPS_STORE = 'steps';
const BY_SET = 'setId';

interface EditsRecord {
  id: number;
  /** The set of packages, see `sessionIdFromFileIds`. */
  setId: string;
  position: number;
  /** Number of changed files, to show without reading the steps. */
  changed: number;
  /** Grows with every write, to notice writes of another tab. */
  revision: number;
}

/** Edits as they are in the database. */
export interface StoredEdits extends EditHistory {
  id: number;
  revision: number;
}

const openDb = () =>
  openIDB({
    name: DB_NAME,
    version: 1,
    upgrade(db) {
      db.createObjectStore(EDITS_STORE, { keyPath: 'id', autoIncrement: true })
        .createIndex(BY_SET, 'setId', { unique: true });
      db.createObjectStore(STEPS_STORE);
    },
  });

const stepsFrom = (id: number, index: number) => IDBKeyRange.bound([id, index], [id, Infinity]);

const isCurrent = (record: EditsRecord | undefined, edits: StoredEdits | null) =>
  record?.id === edits?.id && record?.revision === edits?.revision;

const findRecord = (tx: IDBTransaction, setId: string) =>
  reqAwait<EditsRecord | undefined>(tx.objectStore(EDITS_STORE).index(BY_SET).get(setId));

/** Number of changed files by set of packages. */
export async function listChangeCounts(): Promise<Map<string, number>> {
  const tx = (await openDb()).transaction(EDITS_STORE, 'readonly');
  const all = await reqAwait<EditsRecord[]>(tx.objectStore(EDITS_STORE).getAll());
  return new Map(all.map((r) => [r.setId, r.changed]));
}

export async function loadEdits(setId: string): Promise<StoredEdits | null> {
  const tx = (await openDb()).transaction([EDITS_STORE, STEPS_STORE], 'readonly');
  const record = await findRecord(tx, setId);
  if (!record) return null;
  const { id, position, revision } = record;
  const steps = await reqAwait<EditStep[]>(tx.objectStore(STEPS_STORE).getAll(stepsFrom(id, 0)));
  return { id, position, revision, steps };
}

/**
 * Write `next` over `prev`, which is what was loaded or saved last. Fails without changing
 * anything if another tab has written since then.
 */
export async function saveEdits(
  setId: string,
  prev: StoredEdits | null,
  { steps, position }: EditHistory,
): Promise<StoredEdits> {
  const tx = (await openDb()).transaction([EDITS_STORE, STEPS_STORE], 'readwrite');
  const done = txAwait(tx);
  const record = await findRecord(tx, setId);
  if (!isCurrent(record, prev)) {
    throw new Error('These packages were edited in another tab. Reload the page to see its edits.');
  }

  const fields = {
    setId,
    position,
    changed: countChanges(currentChanges({ steps, position })).total,
    revision: (prev?.revision ?? 0) + 1,
  };
  const id = (await reqAwait(
    tx.objectStore(EDITS_STORE).put(prev ? { ...fields, id: prev.id } : fields),
  )) as number;

  let kept = 0;
  while (kept < steps.length && steps[kept] === prev?.steps[kept]) kept++;
  const store = tx.objectStore(STEPS_STORE);
  store.delete(stepsFrom(id, kept));
  for (let i = kept; i < steps.length; i++) store.put(steps[i], [id, i]);

  await done;
  return { id, steps, position, revision: fields.revision };
}

/**
 * Attach edits to another set of packages. Returns `false` and changes nothing if that set has
 * edits of its own or another tab has changed these ones.
 */
export async function moveEdits(
  fromSetId: string,
  edits: StoredEdits,
  toSetId: string,
): Promise<boolean> {
  const tx = (await openDb()).transaction(EDITS_STORE, 'readwrite');
  const done = txAwait(tx);
  const record = await findRecord(tx, fromSetId);
  if (!record || !isCurrent(record, edits) || (await findRecord(tx, toSetId))) return false;
  tx.objectStore(EDITS_STORE).put({ ...record, setId: toSetId, revision: record.revision + 1 });
  await done;
  return true;
}

export async function deleteEdits(setId: string): Promise<void> {
  const tx = (await openDb()).transaction([EDITS_STORE, STEPS_STORE], 'readwrite');
  const done = txAwait(tx);
  const record = await findRecord(tx, setId);
  if (!record) return;
  tx.objectStore(EDITS_STORE).delete(record.id);
  tx.objectStore(STEPS_STORE).delete(stepsFrom(record.id, 0));
  await done;
}

export async function clearEdits(): Promise<void> {
  const tx = (await openDb()).transaction([EDITS_STORE, STEPS_STORE], 'readwrite');
  tx.objectStore(EDITS_STORE).clear();
  tx.objectStore(STEPS_STORE).clear();
  await txAwait(tx);
}

/** Test-only: drop the cached connection so a new `openDb` reopens the database. */
export const _resetForTests = (): Promise<void> => closeAndForgetIDB(DB_NAME);
