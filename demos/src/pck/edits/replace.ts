import type { AutoangelModule } from '../../types/autoangel';
import { assertUniqueNames, errorText, savePackage, type PackageToSave, type SaveOptions } from './save';

/** Ends of the names that new files have until they are checked, and old ones until they are deleted. */
export const NEW_SUFFIX = '.autoangel-new';
export const OLD_SUFFIX = '.autoangel-old';

export interface Replaced {
  /** Names of the files of each package. */
  files: string[][];
  /** Old files that could not be deleted. */
  undeleted: string[];
}

const openFiles = (packages: readonly PackageToSave[]) =>
  packages.flatMap(({ pckFile, pkxFiles }) => [pckFile, ...pkxFiles]);

/** Check that `folder` has the very files that are open. */
async function assertSameFiles(packages: readonly PackageToSave[], folder: FileSystemDirectoryHandle) {
  for (const open of openFiles(packages)) {
    const file = await folder.getFileHandle(open.name).then((h) => h.getFile(), (e) => {
      if (e instanceof DOMException && e.name === 'NotFoundError') return null;
      throw e;
    });
    if (!file) throw new Error(`There is no ${open.name} in the folder ${folder.name}. Choose the one with the open packages.`);
    if (file.size !== open.size || file.lastModified !== open.lastModified) {
      throw new Error(`${open.name} in the folder ${folder.name} is not the open one, or has changed since it was opened.`);
    }
  }
}

/**
 * Write edited packages in place of the open ones, all of which are in `folder`. The new files are
 * written next to the old ones and checked first, then only renamed; if that fails, everything is
 * renamed back.
 */
export async function replacePackages(
  wasm: AutoangelModule,
  packages: readonly PackageToSave[],
  folder: FileSystemDirectoryHandle,
  /** Keep the old files with `.bak` at the end of their names. */
  keepOld: boolean,
  options: SaveOptions,
): Promise<Replaced> {
  assertUniqueNames(packages);
  await assertSameFiles(packages, folder);

  const oldNames = openFiles(packages).map((f) => f.name);
  const oldSuffix = keepOld ? '.bak' : OLD_SUFFIX;
  const isOpen = (name: string) => oldNames.some((n) => n.toLowerCase() === name.toLowerCase());
  const listFolder = async () => {
    const names: string[] = [];
    for await (const name of folder.keys()) names.push(name);
    return names;
  };
  for (const name of await listFolder()) {
    // The only copy of a package may be among them.
    if (name.endsWith(NEW_SUFFIX) || name.endsWith(OLD_SUFFIX)) {
      throw new Error(`${name} is left from an earlier replacement. Delete it, but if the package itself is missing, rename it back.`);
    }
    if (keepOld && name.toLowerCase().endsWith('.bak') && isOpen(name.slice(0, -'.bak'.length))) {
      throw new Error(`There is already ${name}. Move it away, or do not keep the old files.`);
    }
  }

  const created: string[] = [];
  const renamed: [from: string, to: string][] = [];
  const rename = async (from: string, to: string) => (await folder.getFileHandle(from)).move(to);
  const files: string[][] = [];
  try {
    for (const pkg of packages) {
      files.push(await savePackage(wasm, pkg, folder, NEW_SUFFIX, created, options));
    }
    options.signal.throwIfAborted();

    // Writing takes long enough for something else to change the folder.
    await assertSameFiles(packages, folder);
    const newNames = files.flat();
    const taken = (await listFolder()).find((name) =>
      !isOpen(name) && newNames.some((n) => n.toLowerCase() === name.toLowerCase()));
    if (taken) throw new Error(`${taken} is in the folder but is not open. Open it with its package.`);

    options.onProgress({ stage: 'replacing', file: '' });
    const renames = [
      ...oldNames.map((name) => [name, name + oldSuffix] as const),
      ...newNames.map((name) => [name + NEW_SUFFIX, name] as const),
    ];
    for (const [from, to] of renames) {
      await rename(from, to);
      renamed.push([from, to]);
    }
  } catch (e) {
    const problems: string[] = [];
    for (const [from, to] of renamed.reverse()) {
      await rename(to, from).catch(() => problems.push(`Rename ${to} to ${from}.`));
    }
    for (const name of created) {
      await folder.removeEntry(name).catch(() => problems.push(`Delete ${name}.`));
    }
    if (problems.length > 0) {
      throw new Error(`${errorText(e)}\nNot everything could be put back. Do it in the folder yourself:\n${problems.join('\n')}`);
    }
    throw e;
  }

  const undeleted: string[] = [];
  if (!keepOld) {
    for (const name of oldNames) {
      await folder.removeEntry(name + OLD_SUFFIX).catch(() => undeleted.push(name + OLD_SUFFIX));
    }
  }
  return { files, undeleted };
}
