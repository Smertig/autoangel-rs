/** IndexedDB storage of the game folders that were opened on the maps page. */

import { openIDB, reqAwait, txAwait } from '@shared/util/idb';
import type { MapLocation } from '../location';

const DB_NAME = 'autoangel-maps-history';
const STORE = 'sessions';

export interface Session {
  id: string;
  /** The browser may ask the user again before the page can read it. */
  folder: FileSystemDirectoryHandle;
  /** That of the folder, until the user changes it. */
  name: string;
  /** Number of maps in the folder. */
  maps: number;
  lastUsedAt: number;
  /** What was seen last; null if no map has been opened. */
  location: MapLocation | null;
}

const openDb = () =>
  openIDB({ name: DB_NAME, version: 1, upgrade: (db) => { db.createObjectStore(STORE, { keyPath: 'id' }); } });

async function write<T>(run: (store: IDBObjectStore) => T | Promise<T>): Promise<T> {
  const tx = (await openDb()).transaction(STORE, 'readwrite');
  const done = txAwait(tx);
  const result = await run(tx.objectStore(STORE));
  await done;
  return result;
}

/** The last used first. */
export async function listSessions(): Promise<Session[]> {
  const store = (await openDb()).transaction(STORE, 'readonly').objectStore(STORE);
  const sessions = await reqAwait<Session[]>(store.getAll());
  return sessions.sort((a, b) => b.lastUsedAt - a.lastUsedAt);
}

export const addSession = (session: Session) => write((store) => { store.add(session); });

/** Does nothing if the session was deleted, maybe in another tab. */
export const updateSession = (id: string, changes: Partial<Omit<Session, 'id'>>) =>
  write(async (store) => {
    const session = await reqAwait<Session | undefined>(store.get(id));
    if (session) store.put({ ...session, ...changes });
  });

export const deleteSession = (id: string) => write((store) => { store.delete(id); });

export const clearSessions = () => write((store) => { store.clear(); });
