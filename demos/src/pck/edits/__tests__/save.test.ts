import { beforeAll, expect, it } from 'vitest';
import * as autoangel from 'autoangel';
import wasmData from 'autoangel/autoangel_bg.wasm?url&inline';
import type { AutoangelModule } from '../../../types/autoangel';
import type { KeyConfig } from '../../worker-protocol';
import { partNames, savePackages, type PackageToSave, type SaveProgress } from '../save';

const wasm = autoangel as unknown as AutoangelModule;

beforeAll(async () => {
  autoangel.initSync({ module: await (await fetch(wasmData)).arrayBuffer() });
});

const KEYS: KeyConfig = { key1: 1, key2: 2, guard1: 3, guard2: 4 };
const config = ({ key1, key2, guard1, guard2 }: KeyConfig) =>
  autoangel.PackageConfig.withKeys(key1, key2, guard1, guard2);

/** A package with `a\1.txt` and `a\2.txt`, in which the first one is changed. */
function makePackage(name: string, keys: KeyConfig | null = null): PackageToSave {
  using builder = new autoangel.PckBuilder();
  for (const n of [1, 2]) builder.addFile(`a\\${n}.txt`, new TextEncoder().encode(`text ${n}`));
  const data = builder.toBytes(keys && config(keys)) as Uint8Array<ArrayBuffer>;
  return { pckFile: new File([data], name), pkxFiles: [], keys, changes: [['a/1.txt', new Blob(['new'])]] };
}

type Folder = Map<string, Folder | Blob>;

/** The part of the File System Access API that is used, over a map. */
function directory(content: Folder, write: () => void = () => {}): FileSystemDirectoryHandle {
  return {
    keys: async function* () { yield* content.keys(); },
    getDirectoryHandle: async (name: string) => {
      if (!content.has(name)) content.set(name, new Map());
      return directory(content.get(name) as Folder, write);
    },
    getFileHandle: async (name: string) => {
      content.set(name, new Blob());
      return {
        getFile: async () => new File([content.get(name) as Blob], name),
        createWritable: async () => {
          const chunks: BlobPart[] = [];
          return {
            write: async (chunk: Uint8Array<ArrayBuffer>) => {
              write();
              chunks.push(chunk.slice());
            },
            close: async () => { content.set(name, new Blob(chunks)); },
            abort: async () => {},
          };
        },
      };
    },
    removeEntry: async (name: string) => {
      const entry = content.get(name);
      if (entry instanceof Map && entry.size) throw new DOMException('Not empty', 'InvalidModificationError');
      content.delete(name);
    },
  } as unknown as FileSystemDirectoryHandle;
}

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
  expect(files).toEqual(['a.pck', 'b.pck']);
  const saved = (root.get('new') as Folder).get('b.pck') as Blob;
  using pkg = await autoangel.PckPackage.openFile(new File([saved], 'b.pck'), { config: config(KEYS) });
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
  const root: Folder = new Map([['New', new Map([['file', new Blob()]])]]);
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
  await expect(save([makePackage('a.pck')], directory(root, () => { throw full; }))).rejects.toBe(full);
  expect(root.size).toBe(0);

  const saving = save([makePackage('a.pck')], directory(root, () => {
    (root.get('new') as Folder).set('not ours', new Blob());
    throw full;
  }));
  await expect(saving).rejects.toThrow('The folder new could not be deleted');
  expect([...(root.get('new') as Folder).keys()]).toEqual(['not ours']);
});
