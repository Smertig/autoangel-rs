import { PackageConfig, PckBuilder } from 'autoangel';
import type { KeyConfig } from '../../worker-protocol';
import type { PackageToSave } from '../save';

export const config = ({ key1, key2, guard1, guard2 }: KeyConfig) =>
  PackageConfig.withKeys(key1, key2, guard1, guard2);

/** A package with `a\\1.txt` and `a\\2.txt`, in which the first one is changed. */
export function makePackage(name: string, keys: KeyConfig | null = null): PackageToSave {
  using builder = new PckBuilder();
  for (const n of [1, 2]) builder.addFile(`a\\${n}.txt`, new TextEncoder().encode(`text ${n}`));
  const data = builder.toBytes(keys && config(keys)) as Uint8Array<ArrayBuffer>;
  return {
    pckFile: new File([data], name, { lastModified: 1000 }),
    pkxFiles: [],
    keys,
    changes: [['a/1.txt', new Blob(['new'])]],
  };
}

export type Folder = Map<string, Folder | File>;

/** The part of the File System Access API that is used, over a map. `before` may throw an error. */
export function directory(
  content: Folder,
  before: (operation: 'write' | 'move' | 'remove', name: string) => void = () => {},
): FileSystemDirectoryHandle {
  return {
    name: 'folder',
    keys: async function* () { yield* [...content.keys()]; },
    getDirectoryHandle: async (name: string, options?: { create?: boolean }) => {
      if (!content.has(name)) {
        if (!options?.create) throw new DOMException('No such folder', 'NotFoundError');
        content.set(name, new Map());
      }
      return directory(content.get(name) as Folder, before);
    },
    getFileHandle: async (name: string, options?: { create?: boolean }) => {
      if (!content.has(name)) {
        if (!options?.create) throw new DOMException('No such file', 'NotFoundError');
        content.set(name, new File([], name));
      }
      return {
        getFile: async () => content.get(name) as File,
        move: async (to: string) => {
          before('move', name);
          content.set(to, content.get(name)!);
          content.delete(name);
        },
        createWritable: async () => {
          const chunks: BlobPart[] = [];
          return {
            write: async (chunk: Uint8Array<ArrayBuffer>) => {
              before('write', name);
              chunks.push(chunk.slice());
            },
            close: async () => { content.set(name, new File(chunks, name)); },
            abort: async () => {},
          };
        },
      };
    },
    removeEntry: async (name: string) => {
      before('remove', name);
      const entry = content.get(name);
      if (!entry) throw new DOMException('No such file', 'NotFoundError');
      if (entry instanceof Map && entry.size) throw new DOMException('Not empty', 'InvalidModificationError');
      content.delete(name);
    },
  } as unknown as FileSystemDirectoryHandle;
}
