/// <reference lib="webworker" />

import type { AutoangelModule } from '../../types/autoangel';
import { replaceInClient, type DiskChange } from './clientFolder';
import { replacePackages, type Replaced } from './replace';
import { errorText, savePackages, type PackageToSave, type SaveOptions, type SaveProgress } from './save';

export type SaveTarget =
  | { kind: 'new'; parent: FileSystemDirectoryHandle; /** Name of the new folder. */ name: string }
  | { kind: 'replace'; folder: FileSystemDirectoryHandle; keepOld: boolean }
  /** `packages` and other `files` in the folder of the game. */
  | { kind: 'client'; folder: FileSystemDirectoryHandle; files: DiskChange[]; keepOld: boolean };

export type SaveRequest =
  | {
    type: 'save';
    cdn: string;
    packages: PackageToSave[];
    target: SaveTarget;
  }
  | { type: 'cancel' };

export type SaveEvent =
  | ({ type: 'progress' } & SaveProgress)
  /** `undeleted` are old files that could not be deleted. */
  | { type: 'saved'; files: string[][]; undeleted: string[] }
  | { type: 'cancelled' }
  | { type: 'error'; message: string };

async function save(
  wasm: AutoangelModule,
  packages: PackageToSave[],
  target: SaveTarget,
  options: SaveOptions,
): Promise<Replaced> {
  switch (target.kind) {
    case 'new':
      return { files: await savePackages(wasm, packages, target.parent, target.name, options), undeleted: [] };
    case 'replace':
      return replacePackages(wasm, packages, target.folder, target.keepOld, options);
    case 'client':
      return replaceInClient(wasm, packages, target.files, target.folder, target.keepOld, options);
  }
}

const abort = new AbortController();
const post = (event: SaveEvent) => self.postMessage(event);

self.onmessage = async ({ data }: MessageEvent<SaveRequest>) => {
  if (data.type === 'cancel') {
    abort.abort();
    return;
  }
  const { cdn, packages, target } = data;
  try {
    const wasm: AutoangelModule = await import(/* @vite-ignore */ `${cdn}/autoangel.js`);
    await wasm.default(`${cdn}/autoangel_bg.wasm`);
    const options: SaveOptions = {
      signal: abort.signal,
      onProgress: (progress) => post({ type: 'progress', ...progress }),
    };
    post({ type: 'saved', ...await save(wasm, packages, target, options) });
  } catch (e) {
    const isCancelled = abort.signal.aborted && e === abort.signal.reason;
    post(isCancelled ? { type: 'cancelled' } : { type: 'error', message: errorText(e) });
  }
};
