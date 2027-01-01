/**
 * A model copied with its dependencies, to paste into other packages. It is kept in the browser, so
 * it can be pasted in another tab, or in this one after other packages are opened.
 */

import { collectDependencies } from './collect-dependencies';
import { createPatch } from './create-patch';
import { openIDB, reqAwait, txAwait } from './idb';
import { basename } from './path';
import type { DownloadReport, ViewerContext } from '../formats/types';

const NAME = 'autoangel-copied-model';
const STORE = 'copied';
/** Only the last copied model is kept. */
const KEY = 'last';
/** It is forgotten this long after it was copied or pasted last. */
const KEPT_FOR_MS = 24 * 60 * 60 * 1000;

export interface CopiedModel {
  /** E.g. `sword.ecm`. */
  name: string;
  fileCount: number;
  /** A patch that adds all the files. */
  patch: Blob;
  /** Files it refers to that were not found. */
  missing: string[];
  /** Files that could not be read, so what they refer to is unknown. */
  unparsed: string[];
  expiresAt: number;
}

const openDb = () =>
  openIDB({ name: NAME, version: 1, upgrade: (db) => void db.createObjectStore(STORE) });

const readLast = (tx: IDBTransaction) =>
  reqAwait<CopiedModel | undefined>(tx.objectStore(STORE).get(KEY));

/** Keep the model that `update` makes of the kept one, and tell it to all tabs. */
async function updateCopiedModel(
  update: (kept: CopiedModel | undefined) => Omit<CopiedModel, 'expiresAt'> | undefined,
): Promise<void> {
  const tx = (await openDb()).transaction(STORE, 'readwrite');
  const done = txAwait(tx);
  const next = update(await readLast(tx));
  if (next) tx.objectStore(STORE).put({ ...next, expiresAt: Date.now() + KEPT_FOR_MS }, KEY);
  await done;
  const channel = new BroadcastChannel(NAME);
  channel.postMessage(null);
  channel.close();
}

/** The model copied last, if it is still kept. */
export async function getCopiedModel(): Promise<CopiedModel | null> {
  const tx = (await openDb()).transaction(STORE, 'readwrite');
  const done = txAwait(tx);
  const model = await readLast(tx);
  const isExpired = model !== undefined && model.expiresAt <= Date.now();
  if (isExpired) tx.objectStore(STORE).delete(KEY);
  await done;
  return model && !isExpired ? model : null;
}

/** Keep the model for longer, as it has just been pasted. */
export const keepCopiedModel = (): Promise<void> => updateCopiedModel((kept) => kept);

/** Calls `onChange` when a model is copied or pasted in any tab. Returns how to stop that. */
export function watchCopiedModel(onChange: () => void): () => void {
  const channel = new BroadcastChannel(NAME);
  channel.onmessage = onChange;
  return () => channel.close();
}

export async function copyModel(
  { path, pkg, wasm }: Pick<ViewerContext, 'path' | 'pkg' | 'wasm'>,
): Promise<DownloadReport> {
  const { files, missing, unparsed } = await collectDependencies(wasm, path, pkg);
  const name = basename(path);
  const patch = await createPatch(
    wasm,
    [...files].map(([path, data]) => ({ path, before: null, after: async () => data })),
    '',
  );
  await updateCopiedModel(() => ({
    name,
    fileCount: files.size,
    patch,
    missing: missing.map((m) => m.candidates[0]),
    unparsed,
  }));
  return { fileCount: files.size, missing, unparsed };
}
