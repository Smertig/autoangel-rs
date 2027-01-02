import type { AutoangelModule, PckPackage } from '../../types/autoangel';
import { classifyMultiPackageDrop, type PackageDrop } from '@shared/util/files';
import { bytesEqual } from '@shared/util/bytes';
import { basename } from '@shared/util/path';
import { findFile, findFolder, type CreatedFolder, type FoundFolder } from './folders';
import { rootOf } from './newPath';
import { JOURNAL, renameJournal } from './renameJournal';
import { isTemporary, packageReplacement, replaceFiles, type Replaced, type Replacement } from './replace';
import { packageConfig, type PackageToSave, type SaveOptions } from './save';
import type { KeyConfig } from '../worker-protocol';

/** Where a file of the game is, or is to be added. */
type Place =
  | { kind: 'package'; drop: PackageDrop }
  /** `file` is `null` if it does not exist. */
  | { kind: 'disk'; file: File | null };

/** What to do with one file of the game. */
export interface ClientChange {
  path: string;
  place: Place;
  /** Whether the file exists now. */
  exists: boolean;
  /** `null` for a deleted file. */
  content: Blob | null;
}

/** A change of a file that is not in a package. */
export interface DiskChange {
  path: string;
  old: File | null;
  content: Blob | null;
}

/** Reads files of the game wherever they are: in its packages or in the folder itself. */
export class ClientFolder {
  private readonly packages = new Map<string, Promise<{ drop: PackageDrop; pkg: PckPackage } | null>>();

  constructor(
    private readonly wasm: AutoangelModule,
    private readonly folder: FileSystemDirectoryHandle,
    private readonly keys: KeyConfig | null,
  ) {}

  /** The package of a root folder has its name. */
  private openPackage(stem: string) {
    let opened = this.packages.get(stem);
    if (!opened) {
      opened = this.readPackage(stem);
      this.packages.set(stem, opened);
    }
    return opened;
  }

  private async readPackage(stem: string) {
    const parts: File[] = [];
    for await (const name of this.folder.keys()) {
      const [, ofPart] = name.toLowerCase().match(/^(.+)\.(?:pck|pkx\d*)$/) ?? [];
      if (ofPart === stem) parts.push(await (await this.folder.getFileHandle(name)).getFile());
    }
    const found = classifyMultiPackageDrop(parts);
    if (!found.ok) throw new Error(found.error);
    const [drop] = found.packages;
    if (!drop) return null;
    const pkg = await this.wasm.PckPackage.openFile(drop.pck, {
      pkxFiles: drop.pkxFiles,
      config: packageConfig(this.wasm, this.keys),
    }).catch((e: unknown) => {
      // Of the library's message, only the first line is for people.
      throw new Error(`Cannot open ${drop.pck.name}: ${String(e instanceof Error ? e.message : e).split('\n')[0]}`);
    });
    return { drop, pkg };
  }

  /**
   * Find a file like the game does: in the package first, then on the disk. One that does not exist
   * belongs to the package, if there is one.
   */
  async find(path: string): Promise<{ place: Place; content: Uint8Array | undefined }> {
    if (path === JOURNAL || isTemporary(path)) {
      throw new Error('The page needs this name for itself while it replaces files');
    }
    const root = rootOf(path).slice(0, -1);
    const opened = root ? await this.openPackage(root) : null;
    const packed = await opened?.pkg.getFile(path);
    if (opened && packed) return { place: { kind: 'package', drop: opened.drop }, content: packed };
    const folder = await findFolder(this.folder, path);
    const file = folder && await findFile(folder.handle, basename(path));
    if (file) return { place: { kind: 'disk', file }, content: new Uint8Array(await file.arrayBuffer()) };
    return {
      place: opened ? { kind: 'package', drop: opened.drop } : { kind: 'disk', file: null },
      content: undefined,
    };
  }

  async close(): Promise<void> {
    for (const opened of this.packages.values()) (await opened.catch(() => null))?.pkg.free();
    this.packages.clear();
  }
}

/** Whether it looks like the folder of the game: with packages in it, or with maps if it is unpacked. */
export async function isClientFolder(folder: FileSystemDirectoryHandle): Promise<boolean> {
  for await (const name of folder.keys()) {
    if (/\.pck$|^maps$/i.test(name)) return true;
  }
  return false;
}

/** Split changes into those of packages and those of other files. */
export function groupChanges(
  changes: readonly ClientChange[],
  keys: KeyConfig | null,
): { packages: PackageToSave[]; files: DiskChange[] } {
  const packages = new Map<PackageDrop, PackageToSave>();
  const files: DiskChange[] = [];
  for (const { path, place, content } of changes) {
    if (place.kind === 'disk') {
      files.push({ path, old: place.file, content });
      continue;
    }
    const { drop } = place;
    if (!packages.has(drop)) packages.set(drop, { pckFile: drop.pck, pkxFiles: drop.pkxFiles, keys, changes: [] });
    packages.get(drop)!.changes.push([path, content]);
  }
  return { packages: [...packages.values()], files };
}

/** Write a file with `suffix` added to its name and check it. */
async function writeFile(
  folder: FoundFolder,
  name: string,
  content: Blob,
  suffix: string,
  created: string[],
  { signal, onProgress }: SaveOptions,
): Promise<void> {
  signal.throwIfAborted();
  const data = new Uint8Array(await content.arrayBuffer());
  onProgress({ stage: 'writing', file: folder.path + name, done: 0, total: data.length });
  const handle = await folder.handle.getFileHandle(name + suffix, { create: true });
  created.push(name + suffix);
  const writable = await handle.createWritable();
  try {
    await writable.write(data);
    await writable.close();
  } catch (e) {
    await writable.abort().catch(() => {});
    throw e;
  }
  const written = new Uint8Array(await (await handle.getFile()).arrayBuffer());
  if (!bytesEqual(written, data)) throw new Error(`The saved ${folder.path}${name} is damaged.`);
}

/** Change packages and other files in the folder of the game: all of them or none. */
export async function replaceInClient(
  wasm: AutoangelModule,
  packages: readonly PackageToSave[],
  files: readonly DiskChange[],
  root: FileSystemDirectoryHandle,
  keepOld: boolean,
  options: SaveOptions,
): Promise<Replaced> {
  const createdFolders: CreatedFolder[] = [];
  try {
    const replacements: Replacement[] = packages.map((pkg) => packageReplacement(wasm, pkg, root, options));
    for (const { path, old, content } of files) {
      const folder = (await findFolder(root, path, createdFolders))!;
      const name = old?.name ?? basename(path);
      replacements.push({
        folder: folder.handle,
        path: folder.path,
        old: old ? [old] : [],
        write: async (suffix, created) => {
          if (!content) return [];
          await writeFile(folder, name, content, suffix, created, options);
          return [name];
        },
      });
    }
    return await replaceFiles(replacements, keepOld, options, renameJournal(root));
  } catch (e) {
    for (const { parent, name } of createdFolders.reverse()) {
      // One that is not empty stays.
      await parent.removeEntry(name).catch(() => {});
    }
    throw e;
  }
}
