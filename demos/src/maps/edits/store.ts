/** IndexedDB storage of edits of maps: one record per `.ecwld` file. */

import { openIDB, reqAwait, txAwait } from '@shared/util/idb';
import type { MapHistory } from './types';

const DB_NAME = 'autoangel-map-edits';
const STORE = 'edits';

export interface StoredEdits extends MapHistory {
  /** See `fileFingerprint`. */
  fileId: string;
  /** Grows with every write, to notice writes of another tab. */
  revision: number;
}

const openDb = () =>
  openIDB({ name: DB_NAME, version: 1, upgrade: (db) => { db.createObjectStore(STORE, { keyPath: 'fileId' }); } });

const find = (tx: IDBTransaction, fileId: string) =>
  reqAwait<StoredEdits | undefined>(tx.objectStore(STORE).get(fileId));

/** The edits of a file; of revision 0 if it has none. */
export async function loadEdits(fileId: string): Promise<StoredEdits> {
  const stored = await find((await openDb()).transaction(STORE, 'readonly'), fileId);
  return stored ?? { fileId, steps: [], position: 0, revision: 0 };
}

/**
 * Write `next` over `prev`, which is what was loaded or saved last. Fails without changing
 * anything if another tab has written since then.
 */
export async function saveEdits(prev: StoredEdits, { steps, position }: MapHistory): Promise<StoredEdits> {
  const tx = (await openDb()).transaction(STORE, 'readwrite');
  const done = txAwait(tx);
  const current = await find(tx, prev.fileId);
  if ((current?.revision ?? 0) !== prev.revision) {
    throw new Error('This map was edited in another tab. Reload the page to see its edits.');
  }
  const saved = { fileId: prev.fileId, steps, position, revision: prev.revision + 1 };
  tx.objectStore(STORE).put(saved);
  await done;
  return saved;
}
