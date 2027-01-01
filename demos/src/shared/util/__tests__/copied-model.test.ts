import 'fake-indexeddb/auto';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import * as autoangel from 'autoangel';
import wasmData from 'autoangel/autoangel_bg.wasm?url&inline';
import type { PackageView } from '../../package';
import type { AutoangelModule } from '../../../types/autoangel';
import { copyModel, getCopiedModel, keepCopiedModel } from '../copied-model';

beforeAll(async () => {
  autoangel.initSync({ module: await (await fetch(wasmData)).arrayBuffer() });
});
afterEach(() => vi.useRealTimers());

const HOUR = 60 * 60 * 1000;

it('keeps the last model for a day after it was copied or pasted', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const pkg = { resolve: (p: string) => p, read: async () => new Uint8Array([1]) } as unknown as PackageView;
  await copyModel({ path: 'a/1.txt', pkg, wasm: autoangel as unknown as AutoangelModule });
  await copyModel({ path: 'a/2.txt', pkg, wasm: autoangel as unknown as AutoangelModule });
  expect((await getCopiedModel())?.name).toBe('2.txt');

  vi.advanceTimersByTime(20 * HOUR);
  await keepCopiedModel();
  vi.advanceTimersByTime(20 * HOUR);
  expect((await getCopiedModel())?.name).toBe('2.txt');
  vi.advanceTimersByTime(5 * HOUR);
  expect(await getCopiedModel()).toBeNull();
});
