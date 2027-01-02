/** Whether a file or a folder was not found. */
export const isMissing = (e: unknown) => e instanceof DOMException && e.name === 'NotFoundError';

/** The name as it is on the disk, whatever its case. */
export async function findName(folder: FileSystemDirectoryHandle, name: string): Promise<string | null> {
  for await (const existing of folder.keys()) {
    if (existing.toLowerCase() === name.toLowerCase()) return existing;
  }
  return null;
}

export async function findFile(folder: FileSystemDirectoryHandle, name: string): Promise<File | null> {
  const existing = await findName(folder, name);
  return existing === null ? null : (await folder.getFileHandle(existing)).getFile();
}

export interface FoundFolder {
  handle: FileSystemDirectoryHandle;
  /** Path as on the disk, with `/` at the end; empty for the folder of the game. */
  path: string;
}

export interface CreatedFolder {
  parent: FileSystemDirectoryHandle;
  name: string;
}

/** Find the folder that the file `path` is in; if `created` is given, create missing ones and add them to it. */
export async function findFolder(
  root: FileSystemDirectoryHandle,
  path: string,
  created?: CreatedFolder[],
): Promise<FoundFolder | null> {
  const found: FoundFolder = { handle: root, path: '' };
  for (const part of path.split('/').slice(0, -1)) {
    const parent = found.handle;
    const existing = await findName(parent, part);
    if (existing === null && !created) return null;
    const name = existing ?? part;
    found.handle = await parent.getDirectoryHandle(name, { create: existing === null });
    if (existing === null) created!.push({ parent, name });
    found.path += `${name}/`;
  }
  return found;
}
