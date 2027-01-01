/// <reference lib="webworker" />

import type { AutoangelModule } from '../../types/autoangel';
import { errorText, savePackages, type PackageToSave, type SaveProgress } from './save';

export type SaveRequest =
  | {
    type: 'save';
    cdn: string;
    packages: PackageToSave[];
    parent: FileSystemDirectoryHandle;
    /** Name of the new folder. */
    name: string;
  }
  | { type: 'cancel' };

export type SaveEvent =
  | ({ type: 'progress' } & SaveProgress)
  | { type: 'saved'; files: string[] }
  | { type: 'cancelled' }
  | { type: 'error'; message: string };

const abort = new AbortController();
const post = (event: SaveEvent) => self.postMessage(event);

self.onmessage = async ({ data }: MessageEvent<SaveRequest>) => {
  if (data.type === 'cancel') {
    abort.abort();
    return;
  }
  const { cdn, packages, parent, name } = data;
  try {
    const wasm: AutoangelModule = await import(/* @vite-ignore */ `${cdn}/autoangel.js`);
    await wasm.default(`${cdn}/autoangel_bg.wasm`);
    const files = await savePackages(wasm, packages, parent, name, {
      signal: abort.signal,
      onProgress: (progress) => post({ type: 'progress', ...progress }),
    });
    post({ type: 'saved', files });
  } catch (e) {
    const isCancelled = abort.signal.aborted && e === abort.signal.reason;
    post(isCancelled ? { type: 'cancelled' } : { type: 'error', message: errorText(e) });
  }
};
