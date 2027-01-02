/** IndexedDB storage of edits of maps: one record per map as it is on the disk. */

import { openIDB, reqAwait, txAwait } from '@shared/util/idb';
import { fileFingerprint } from '../../pck/history/types';
import type { MapFiles } from '../client-files';
import type { MapHistory } from './types';

const DB_NAME = 'autoangel-map-edits';
const STORE = 'edits';

export interface StoredEdits extends MapHistory {
  /** Fingerprints of the files of the map. See `mapFileId`. */
  fileId: string;
  /** Grows with every write, to notice writes of another tab. */
  revision: number;
}

const openDb = () =>
  openIDB({ name: DB_NAME, version: 1, upgrade: (db) => { db.createObjectStore(STORE, { keyPath: 'fileId' }); } });

const find = (tx: IDBTransaction, fileId: string) =>
  reqAwait<StoredEdits | undefined>(tx.objectStore(STORE).get(fileId));

/** Of a map on this device. Moving a building may change only the `.ecbsd`. */
export function mapFileId(name: string, files: MapFiles): string | null {
  const [ecwld, ecbsd] = ['ecwld', 'ecbsd'].map((ext) => files.get(`${name}.${ext}`));
  return ecwld instanceof File && ecbsd instanceof File
    ? `${fileFingerprint(ecwld)}\n${fileFingerprint(ecbsd)}`
    : null;
}

/**
 * Of a map of a host, which tells its own `mapFileId`. Kept apart, so that no host can get to the edits
 * of maps on this device.
 */
export const sharedMapId = (idOfHost: string) => `shared:${idOfHost}`;

/** The edits of a map; of revision 0 if it has none. */
export async function loadEdits(fileId: string): Promise<StoredEdits> {
  const tx = (await openDb()).transaction(STORE, 'readwrite');
  const done = txAwait(tx);
  let stored = await find(tx, fileId);
  // Edits used to be kept by the `.ecwld` alone. Moved rather than copied, so that they do not
  // come back once they are applied to the files.
  const [oldId] = fileId.split('\n');
  const old = stored ? undefined : await find(tx, oldId);
  if (old) {
    stored = { ...old, fileId };
    tx.objectStore(STORE).put(stored);
    tx.objectStore(STORE).delete(oldId);
  }
  await done;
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
