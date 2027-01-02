import type { AutoangelModule, PckPackage } from '../../types/autoangel';
import { bytesEqual } from '@shared/util/bytes';
import { fileStem } from '@shared/util/files';
import type { KeyConfig } from '../worker-protocol';

export interface PackageToSave {
  pckFile: File;
  pkxFiles: File[];
  keys: KeyConfig | null;
  /** New contents by path; `null` for a deleted file. */
  changes: [path: string, content: Blob | null][];
}

export interface SaveProgress {
  stage: 'reading' | 'writing' | 'finishing' | 'checking' | 'replacing';
  /** Name of the file. */
  file: string;
  /** Bytes of the file, while writing. */
  done?: number;
  total?: number;
}

export interface SaveOptions {
  signal: AbortSignal;
  onProgress: (progress: SaveProgress) => void;
}

/**
 * Save edited copies of packages to a new folder `name` in `parent` and check them. If it fails,
 * they and the folder are deleted. Returns names of the files of each package.
 */
export async function savePackages(
  wasm: AutoangelModule,
  packages: readonly PackageToSave[],
  parent: FileSystemDirectoryHandle,
  name: string,
  options: SaveOptions,
): Promise<string[][]> {
  assertUniqueNames(packages);
  // Its files are deleted on a failure, so it has to be a new one.
  for await (const existing of parent.keys()) {
    if (existing.toLowerCase() === name.toLowerCase()) throw new Error(`There is already a folder ${name}.`);
  }
  const folder = await parent.getDirectoryHandle(name, { create: true });
  const created: string[] = [];
  try {
    const files: string[][] = [];
    for (const pkg of packages) files.push(await savePackage(wasm, pkg, folder, '', created, options));
    options.signal.throwIfAborted();
    return files;
  } catch (e) {
    try {
      // Only what was written here: a folder with other files in it is not deleted.
      for (const file of created) await folder.removeEntry(file);
      await parent.removeEntry(name);
    } catch {
      throw new Error(`${errorText(e)}\nThe folder ${name} could not be deleted: its files are not usable.`);
    }
    throw e;
  }
}

/** Files of two packages with the same name would be written over each other. */
export function assertUniqueNames(packages: readonly PackageToSave[]): void {
  const pckNames = new Set<string>();
  for (const { pckFile: { name } } of packages) {
    if (pckNames.has(name.toLowerCase())) {
      throw new Error(`Two of the changed packages are named ${name}. Close one of them, save the other, then open it again.`);
    }
    pckNames.add(name.toLowerCase());
  }
}

/** Names of the parts, as the game expects them: `.pck`, `.pkx`, `.pkx1`, `.pkx2`, … */
export function partNames(pckName: string, count: number): string[] {
  const stem = fileStem(pckName);
  return Array.from({ length: count }, (_, i) =>
    i === 0 ? pckName : `${stem}.pkx${i === 1 ? '' : i - 1}`);
}

export const packageConfig = (wasm: AutoangelModule, keys: KeyConfig | null) =>
  keys ? wasm.PackageConfig.withKeys(keys.key1, keys.key2, keys.guard1, keys.guard2) : undefined;

export const packageSize = ({ pckFile, pkxFiles }: PackageToSave): number =>
  [pckFile, ...pkxFiles].reduce((n, f) => n + f.size, 0);

/** Write an edited copy of a package and check it. Returns names of its files without `suffix`. */
export async function savePackage(
  wasm: AutoangelModule,
  { pckFile, pkxFiles, keys, changes }: PackageToSave,
  folder: FileSystemDirectoryHandle,
  /** Added to the names on the disk. */
  suffix: string,
  /** Names on the disk of the written files are added to it. */
  created: string[],
  { signal, onProgress }: SaveOptions,
): Promise<string[]> {
  signal.throwIfAborted();
  // The library takes ownership of a config, so each call needs its own.
  const config = () => packageConfig(wasm, keys);
  const open = (pck: File, pkx: File[]): Promise<PckPackage> =>
    wasm.PckPackage.openFile(pck, { pkxFiles: pkx, config: config() });

  onProgress({ stage: 'reading', file: pckFile.name });
  using source = await open(pckFile, pkxFiles).catch((e) => { throw sourceError(e); });
  using builder = source.toBuilder();
  for (const [path, content] of changes) {
    signal.throwIfAborted();
    // Packages have `\` in paths.
    const packagePath = path.replaceAll('/', '\\');
    if (content) builder.addFile(packagePath, new Uint8Array(await content.arrayBuffer()));
    else builder.removeFile(packagePath);
  }

  const sizes = builder.partSizes(config());
  const names = partNames(pckFile.name, sizes.length);
  const parts: FileSystemFileHandle[] = [];
  let writable: FileSystemWritableFileStream | null = null;
  let written = 0;
  /** What went wrong on the side of the disk: the library makes a text of it. */
  let writeError: unknown = null;

  const finishPart = async () => {
    if (!writable) return;
    onProgress({ stage: 'finishing', file: names[parts.length - 1] });
    await writable.close();
    writable = null;
  };
  try {
    await builder.save(async (part, chunk) => {
      try {
        signal.throwIfAborted();
        if (part === parts.length) {
          await finishPart();
          const handle = await folder.getFileHandle(names[part] + suffix, { create: true });
          created.push(names[part] + suffix);
          parts.push(handle);
          writable = await handle.createWritable();
          written = 0;
        }
        await writable!.write(chunk);
        written += chunk.length;
        onProgress({ stage: 'writing', file: names[part], done: written, total: sizes[part] });
      } catch (e) {
        writeError = e;
        throw e;
      }
    }, config());
    await finishPart();
  } catch (e) {
    await (writable as FileSystemWritableFileStream | null)?.abort().catch(() => {});
    throw writeError ?? sourceError(e);
  }

  signal.throwIfAborted();
  onProgress({ stage: 'checking', file: pckFile.name });
  const files = await Promise.all(parts.map((p) => p.getFile()));
  const fail = (what: string) => new Error(`The saved ${pckFile.name} is damaged: ${what}.`);
  const wrongSize = files.findIndex((f, i) => f.size !== sizes[i]);
  if (files.length !== sizes.length || wrongSize >= 0) throw fail('its size is wrong');
  using saved = await open(files[0], files.slice(1));
  const expected = new Set(builder.fileList());
  const list = saved.fileList();
  if (list.length !== expected.size || !list.every((p) => expected.has(p))) {
    throw fail('its list of files is wrong');
  }
  for (const [path, content] of changes) {
    signal.throwIfAborted();
    if (!content) continue;
    const data = await saved.getFile(path);
    if (!data || !bytesEqual(data, new Uint8Array(await content.arrayBuffer()))) {
      throw fail(`${path} is not as expected`);
    }
  }
  return names;
}

/** An error of reading the open packages. */
function sourceError(e: unknown): unknown {
  // A file that was opened cannot be read after it has changed on the disk.
  return /NotReadableError|NotFoundError/.test(String(e))
    ? new Error('The packages were changed on the disk. Open them again.')
    : e;
}

export function errorText(e: unknown): string {
  if (e instanceof DOMException && e.name === 'QuotaExceededError') {
    return 'There is not enough space on the disk.';
  }
  return e instanceof Error ? e.message : String(e);
}
