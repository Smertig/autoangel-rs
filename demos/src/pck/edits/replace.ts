import type { AutoangelModule } from '../../types/autoangel';
import { isMissing } from './folders';
import { assertUniqueNames, errorText, savePackage, type PackageToSave, type SaveOptions } from './save';

/** Ends of the names that new files have until they are checked, and old ones until they are deleted. */
export const NEW_SUFFIX = '.autoangel-new';
export const OLD_SUFFIX = '.autoangel-old';

/** Whether a file with this name is one of those written or renamed by `replaceFiles`. */
export const isTemporary = (name: string) =>
  [NEW_SUFFIX, OLD_SUFFIX].some((suffix) => name.toLowerCase().endsWith(suffix));

export interface Replaced {
  /** Names of the files of each package, then of the others. */
  files: string[][];
  /** Old files that could not be deleted. */
  undeleted: string[];
}

/** Files of one folder that are replaced by others. */
export interface Replacement {
  folder: FileSystemDirectoryHandle;
  /** Path to `folder` with `/` at the end, or an empty one if all replacements are in one folder. */
  path: string;
  old: readonly File[];
  /**
   * Write the new files with `suffix` added to their names, adding these names to `created`, and
   * check them. Returns the names without `suffix`.
   */
  write: (suffix: string, created: string[]) => Promise<string[]>;
}

/** Renaming of a file in the folder `path`, see `Replacement`. */
export interface Rename {
  path: string;
  from: string;
  to: string;
}

/** Remembers the renames, to put the old files back if the page is closed in the middle of them. */
export interface RenameJournal {
  begin: (renames: readonly Rename[]) => Promise<void>;
  /** All is renamed, or is as it was. */
  end: () => Promise<void>;
}

/** Check that the folder has the very files that are to be replaced. */
async function assertSameFiles({ folder, old }: Replacement) {
  for (const open of old) {
    const file = await folder.getFileHandle(open.name).then((h) => h.getFile(), (e) => {
      if (isMissing(e)) return null;
      throw e;
    });
    if (!file) throw new Error(`There is no ${open.name} in the folder ${folder.name}. It was moved, or this is another folder.`);
    if (file.size !== open.size || file.lastModified !== open.lastModified) {
      throw new Error(`${open.name} in the folder ${folder.name} is not the one that was read: it has changed, or this is another folder.`);
    }
  }
}

async function listFolder(folder: FileSystemDirectoryHandle): Promise<string[]> {
  const names: string[] = [];
  for await (const name of folder.keys()) names.push(name);
  return names;
}

/** Write edited packages in place of the open ones, all of which are in `folder`. */
export async function replacePackages(
  wasm: AutoangelModule,
  packages: readonly PackageToSave[],
  folder: FileSystemDirectoryHandle,
  keepOld: boolean,
  options: SaveOptions,
): Promise<Replaced> {
  assertUniqueNames(packages);
  return replaceFiles(packages.map((pkg) => packageReplacement(wasm, pkg, folder, options)), keepOld, options);
}

export const packageReplacement = (
  wasm: AutoangelModule,
  pkg: PackageToSave,
  folder: FileSystemDirectoryHandle,
  options: SaveOptions,
): Replacement => ({
  folder,
  path: '',
  old: [pkg.pckFile, ...pkg.pkxFiles],
  write: (suffix, created) => savePackage(wasm, pkg, folder, suffix, created, options),
});

/**
 * Replace files. The new ones are written next to the old ones and checked first, then only
 * renamed; if that fails, everything is renamed back.
 */
export async function replaceFiles(
  replacements: readonly Replacement[],
  /** Keep the old files with `.bak` at the end of their names. */
  keepOld: boolean,
  { signal, onProgress }: SaveOptions,
  journal?: RenameJournal,
): Promise<Replaced> {
  const oldSuffix = keepOld ? '.bak' : OLD_SUFFIX;
  const isOld = ({ old }: Replacement, name: string) =>
    old.some((f) => f.name.toLowerCase() === name.toLowerCase());
  for (const replacement of replacements) await assertSameFiles(replacement);
  for (const replacement of replacements) {
    for (const name of await listFolder(replacement.folder)) {
      const fullName = replacement.path + name;
      // The only copy of a package may be among them.
      if (isTemporary(name)) {
        throw new Error(`${fullName} is left from an earlier replacement. Delete it, but if the file without this ending is missing, rename it back.`);
      }
      if (keepOld && name.toLowerCase().endsWith('.bak') && isOld(replacement, name.slice(0, -'.bak'.length))) {
        throw new Error(`There is already ${fullName}. Move it away, or do not keep the old files.`);
      }
    }
  }

  const created = replacements.map((): string[] => []);
  const renamed: (Rename & { folder: FileSystemDirectoryHandle })[] = [];
  const files: string[][] = [];
  let isJournalOpen = false;
  try {
    for (const [i, { write }] of replacements.entries()) files.push(await write(NEW_SUFFIX, created[i]));
    signal.throwIfAborted();

    // Writing takes long enough for something else to change the folder.
    for (const [i, replacement] of replacements.entries()) {
      await assertSameFiles(replacement);
      const taken = (await listFolder(replacement.folder)).find((name) =>
        !isOld(replacement, name) && files[i].some((n) => n.toLowerCase() === name.toLowerCase()));
      if (taken) throw new Error(`${replacement.path}${taken} has appeared in the folder, or was not opened with its package.`);
    }

    onProgress({ stage: 'replacing', file: '' });
    const renames = [
      ...replacements.flatMap(({ folder, path, old }) =>
        old.map(({ name }) => ({ folder, path, from: name, to: name + oldSuffix }))),
      ...replacements.flatMap(({ folder, path }, i) =>
        files[i].map((name) => ({ folder, path, from: name + NEW_SUFFIX, to: name }))),
    ];
    // E.g. a new `a.bak` and the old `a` that is kept as `a.bak`.
    const targets = new Set<string>();
    for (const { path, to } of renames) {
      const target = (path + to).toLowerCase();
      if (targets.has(target)) throw new Error(`Two files would be named ${path}${to}. Do not keep the old files.`);
      targets.add(target);
    }
    isJournalOpen = journal !== undefined;
    await journal?.begin(renames.map(({ path, from, to }) => ({ path, from, to })));
    for (const rename of renames) {
      await (await rename.folder.getFileHandle(rename.from)).move(rename.to);
      renamed.push(rename);
    }
    await journal?.end();
  } catch (e) {
    const problems: string[] = [];
    for (const { folder, path, from, to } of renamed.reverse()) {
      await folder.getFileHandle(to).then((h) => h.move(from))
        .catch(() => problems.push(`Rename ${path}${to} to ${from}.`));
    }
    for (const [i, { folder, path }] of replacements.entries()) {
      for (const name of created[i]) {
        await folder.removeEntry(name).catch(() => problems.push(`Delete ${path}${name}.`));
      }
    }
    if (problems.length > 0) {
      throw new Error(`${errorText(e)}\nNot everything could be put back. Do it in the folder yourself:\n${problems.join('\n')}`);
    }
    // If it stays, putting everything back once more changes nothing.
    if (isJournalOpen) await journal!.end().catch(() => {});
    throw e;
  }

  const undeleted: string[] = [];
  if (!keepOld) {
    for (const { folder, path, old } of replacements) {
      for (const { name } of old) {
        await folder.removeEntry(name + OLD_SUFFIX).catch(() => undeleted.push(path + name + OLD_SUFFIX));
      }
    }
  }
  return { files, undeleted };
}
