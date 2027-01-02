import { findFolder, findName, isMissing } from './folders';
import { NEW_SUFFIX, type Rename, type RenameJournal } from './replace';

/** In the folder of the game while its files are being renamed. */
export const JOURNAL = 'autoangel-replacing.json';

export const renameJournal = (folder: FileSystemDirectoryHandle): RenameJournal => ({
  begin: async (renames) => {
    const writable = await (await folder.getFileHandle(JOURNAL, { create: true })).createWritable();
    await writable.write(new TextEncoder().encode(JSON.stringify(renames)));
    await writable.close();
  },
  end: () => folder.removeEntry(JOURNAL),
});

/** Whether replacing was interrupted while the files were being renamed. */
export const isInterrupted = async (root: FileSystemDirectoryHandle): Promise<boolean> =>
  (await findName(root, JOURNAL)) !== null;

/**
 * Put the old files back after an interrupted replacing. It may be interrupted itself and repeated,
 * so a file is deleted only if the old one is known to be elsewhere or to have never existed.
 */
export async function restoreInterrupted(root: FileSystemDirectoryHandle): Promise<void> {
  const text = await (await (await root.getFileHandle(JOURNAL)).getFile()).text();
  // It is empty if even writing of it was interrupted: nothing is renamed yet.
  const renames: Rename[] = text ? JSON.parse(text) : [];
  const isNew = ({ from }: Rename) => from.endsWith(NEW_SUFFIX);
  const remove = async (path: string, name: string) => {
    const folder = await findFolder(root, path);
    await folder?.handle.removeEntry(name).catch((e) => {
      if (!isMissing(e)) throw e;
    });
  };

  const added = new Set(renames.filter(isNew));
  for (const { path, from, to } of renames.filter((r) => !isNew(r))) {
    // The new file may differ in case, e.g. `a.pkx` instead of `a.PKX`.
    const replacing = [...added].find((r) => r.path === path && r.to.toLowerCase() === from.toLowerCase());
    if (replacing) added.delete(replacing);
    const old = await (await findFolder(root, path))?.handle.getFileHandle(to).catch((e) => {
      if (isMissing(e)) return null;
      throw e;
    });
    if (!old) continue;
    if (replacing) {
      await remove(path, from);
      await remove(path, replacing.to);
    }
    await old.move(from);
  }
  for (const { path, to } of added) await remove(path, to);
  for (const { path, from } of renames.filter(isNew)) await remove(path, from);
  await root.removeEntry(JOURNAL);
}
