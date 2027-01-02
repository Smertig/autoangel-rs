import { beforeAll, expect, it } from 'vitest';
import * as autoangel from 'autoangel';
import wasmData from 'autoangel/autoangel_bg.wasm?url&inline';
import type { AutoangelModule } from '../../../types/autoangel';
import { replacePackages } from '../replace';
import type { PackageToSave, SaveProgress } from '../save';
import { directory, makePackage, type Folder } from './folder';

beforeAll(async () => {
  autoangel.initSync({ module: await (await fetch(wasmData)).arrayBuffer() });
});

/** Two open packages in a folder with other files. */
function setUp() {
  const packages = [makePackage('a.pck'), makePackage('b.pck')];
  const files = [...packages.map((p) => p.pckFile), new File(['mine'], 'a.pck.txt')];
  const folder: Folder = new Map(files.map((f) => [f.name, f]));
  return { packages, folder, original: new Map(folder) };
}

const replace = (packages: PackageToSave[], folder: FileSystemDirectoryHandle, {
  keepOld = false,
  signal = new AbortController().signal,
  onProgress = () => {},
}: { keepOld?: boolean; signal?: AbortSignal; onProgress?: (p: SaveProgress) => void } = {}) =>
  replacePackages(autoangel as unknown as AutoangelModule, packages, folder, keepOld, { signal, onProgress });

/** The very same files: others with equal contents would not do. */
function expectSame(folder: Folder, expected: Folder) {
  expect([...folder.keys()].sort()).toEqual([...expected.keys()].sort());
  for (const [name, file] of expected) expect(folder.get(name)).toBe(file);
}

const readText = async (file: Folder | File | undefined, path: string) => {
  using pkg = await autoangel.PckPackage.openFile(file as File);
  return new TextDecoder().decode(await pkg.getFile(path));
};

it('replaces the packages and deletes the old ones', async () => {
  const { packages, folder } = setUp();
  expect(await replace(packages, directory(folder))).toEqual({ files: [['a.pck'], ['b.pck']], undeleted: [] });
  expect([...folder.keys()].sort()).toEqual(['a.pck', 'a.pck.txt', 'b.pck']);
  for (const name of ['a.pck', 'b.pck']) {
    expect(await readText(folder.get(name), 'a/1.txt')).toBe('new');
    expect(await readText(folder.get(name), 'a/2.txt')).toBe('text 2');
  }
});

it('keeps the old packages if asked', async () => {
  const { packages, folder, original } = setUp();
  await replace(packages, directory(folder), { keepOld: true });
  expect([...folder.keys()].sort()).toEqual(['a.pck', 'a.pck.bak', 'a.pck.txt', 'b.pck', 'b.pck.bak']);
  expect(folder.get('a.pck.bak')).toBe(original.get('a.pck'));
});

it('deletes old parts that the new package does not have', async () => {
  const { packages: [a], folder } = setUp();
  const pkx = new File([], 'a.pkx');
  folder.set('a.pkx', pkx);
  await replace([{ ...a, pkxFiles: [pkx] }], directory(folder));
  expect([...folder.keys()].sort()).toEqual(['a.pck', 'a.pck.txt', 'b.pck']);
});

it.each([0, 1, 2, 3])('puts everything back when renaming fails after %i files', async (count) => {
  const { packages, folder, original } = setUp();
  let moves = 0;
  await expect(replace(packages, directory(folder, (operation) => {
    if (operation === 'move' && moves++ === count) throw new Error('The file is used');
  }))).rejects.toThrow(/^The file is used$/);
  expectSame(folder, original);
});

it('tells what to do when something cannot be put back', async () => {
  const { packages, folder, original } = setUp();
  let moves = 0;
  await expect(replace(packages, directory(folder, (operation) => {
    if (operation === 'move' && moves++ > 0) throw new Error('The disk is gone');
  }))).rejects.toThrow('Rename a.pck.autoangel-old to a.pck.');
  expect(folder.get('a.pck.autoangel-old')).toBe(original.get('a.pck'));
});

it('leaves the folder as it was when cancelled or when the disk is full', async () => {
  const { packages, folder, original } = setUp();
  const abort = new AbortController();
  await expect(replace(packages, directory(folder), {
    signal: abort.signal,
    onProgress: (p) => {
      if (p.stage === 'checking' && p.file === 'b.pck') abort.abort();
    },
  })).rejects.toThrow(expect.objectContaining({ name: 'AbortError' }));
  expectSame(folder, original);

  const full = new DOMException('Full', 'QuotaExceededError');
  await expect(replace(packages, directory(folder, (operation, name) => {
    if (operation === 'write' && name.startsWith('b')) throw full;
  }))).rejects.toBe(full);
  expectSame(folder, original);
});

it('lists old files that cannot be deleted', async () => {
  const { packages, folder } = setUp();
  const { undeleted } = await replace(packages, directory(folder, (operation) => {
    if (operation === 'remove') throw new Error('The file is used');
  }));
  expect(undeleted).toEqual(['a.pck.autoangel-old', 'b.pck.autoangel-old']);
  expect(await readText(folder.get('a.pck'), 'a/1.txt')).toBe('new');
});

it.each<[what: string, name: string, file: File | null, keepOld: boolean, message: string]>([
  ['the package is not there', 'a.pck', null, false, 'There is no a.pck'],
  ['the package is another one', 'a.pck', new File(['x'], 'a.pck'), false, 'is not the one that was read'],
  ['there is a copy from an interrupted replacement', 'a.pck.autoangel-old', new File([], ''), false, 'left from an earlier'],
  ['there is such a copy in another case', 'a.pck.AUTOANGEL-NEW', new File([], ''), false, 'left from an earlier'],
  ['there is a copy of the user', 'A.pck.bak', new File([], ''), true, 'There is already A.pck.bak'],
])('changes nothing when %s', async (_, name, file, keepOld, message) => {
  const { packages, folder } = setUp();
  if (file) folder.set(name, file);
  else folder.delete(name);
  const before = new Map(folder);
  await expect(replace(packages, directory(folder), { keepOld })).rejects.toThrow(message);
  expectSame(folder, before);
});

it('changes nothing when a package is changed by something else meanwhile', async () => {
  const { packages, folder } = setUp();
  const other = new File(['other'], 'a.pck');
  await expect(replace(packages, directory(folder), {
    onProgress: (p) => {
      if (p.stage === 'checking') folder.set('a.pck', other);
    },
  })).rejects.toThrow('is not the one that was read');
  expect([...folder.keys()].sort()).toEqual(['a.pck', 'a.pck.txt', 'b.pck']);
  expect(folder.get('a.pck')).toBe(other);
});
