import { beforeAll, expect, it } from 'vitest';
import * as autoangel from 'autoangel';
import wasmData from 'autoangel/autoangel_bg.wasm?url&inline';
import type { AutoangelModule } from '../../../types/autoangel';
import type { KeyConfig } from '../../worker-protocol';
import { partNames, savePackages, type PackageToSave, type SaveProgress } from '../save';
import { config, directory, makePackage, type Folder } from './folder';

const wasm = autoangel as unknown as AutoangelModule;

beforeAll(async () => {
  autoangel.initSync({ module: await (await fetch(wasmData)).arrayBuffer() });
});

const KEYS: KeyConfig = { key1: 1, key2: 2, guard1: 3, guard2: 4 };

const save = (packages: PackageToSave[], parent: FileSystemDirectoryHandle, {
  signal = new AbortController().signal,
  onProgress = () => {},
}: { signal?: AbortSignal; onProgress?: (progress: SaveProgress) => void } = {}) =>
  savePackages(wasm, packages, parent, 'new', { signal, onProgress });

it('names the parts as the game does', () => {
  expect(partNames('Models.pck', 4)).toEqual(['Models.pck', 'Models.pkx', 'Models.pkx1', 'Models.pkx2']);
});

it('saves several packages, each with its own keys', async () => {
  const root: Folder = new Map();
  const files = await save([makePackage('a.pck'), makePackage('b.pck', KEYS)], directory(root));
  expect(files).toEqual([['a.pck'], ['b.pck']]);
  const saved = (root.get('new') as Folder).get('b.pck') as File;
  using pkg = await autoangel.PckPackage.openFile(saved, { config: config(KEYS) });
  expect(new TextDecoder().decode(await pkg.getFile('a/1.txt'))).toBe('new');
  expect(new TextDecoder().decode(await pkg.getFile('a/2.txt'))).toBe('text 2');
});

it('does not write over a package with the same name', async () => {
  const root: Folder = new Map();
  await expect(save([makePackage('a.pck'), makePackage('A.pck')], directory(root)))
    .rejects.toThrow('Two of the changed packages are named A.pck');
  expect(root.size).toBe(0);
});

it('leaves an existing folder alone', async () => {
  const root: Folder = new Map([['New', new Map([['file', new File([], 'file')]])]]);
  await expect(save([makePackage('a.pck')], directory(root))).rejects.toThrow('already a folder');
  expect((root.get('New') as Folder).size).toBe(1);
});

it.each(['reading', 'writing', 'finishing', 'checking'] as const)(
  'leaves nothing when cancelled while %s the last package',
  async (stage) => {
    const root: Folder = new Map();
    const abort = new AbortController();
    const saving = save([makePackage('a.pck'), makePackage('b.pck')], directory(root), {
      signal: abort.signal,
      onProgress: (p) => {
        if (p.stage === stage && p.file === 'b.pck') abort.abort();
      },
    });
    await expect(saving).rejects.toThrow(expect.objectContaining({ name: 'AbortError' }));
    expect(root.size).toBe(0);
  },
);

it('deletes only its own files when the disk is full', async () => {
  const root: Folder = new Map();
  const full = new DOMException('Full', 'QuotaExceededError');
  await expect(save([makePackage('a.pck')], directory(root, (operation) => {
    if (operation === 'write') throw full;
  }))).rejects.toBe(full);
  expect(root.size).toBe(0);

  const saving = save([makePackage('a.pck')], directory(root, (operation) => {
    if (operation !== 'write') return;
    (root.get('new') as Folder).set('not ours', new File([], 'x'));
    throw full;
  }));
  await expect(saving).rejects.toThrow('The folder new could not be deleted');
  expect([...(root.get('new') as Folder).keys()]).toEqual(['not ours']);
});
