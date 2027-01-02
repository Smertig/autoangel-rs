import type { PackageView } from '@shared/package';
import { classifyMultiPackageDrop, type PackageDrop } from '@shared/util/files';
import { normalizePath } from '@shared/util/path';

/** Archives with building models, their textures, the ground's, trees, grass, effects and animated models. */
const PACKAGE_STEMS = new Set(['litmodels', 'building', 'buildings', 'textures', 'trees', 'grasses', 'gfx', 'models']);

/** Files of one map, or their URLs when a host shares it, by lowercase name, e.g. `world.ecwld`
 * or `bsdata/1.dat`. */
export type MapFiles = Map<string, File | string>;

/** Files that can be added to a map, by paths in the archives. */
export interface AddableFiles {
  /** `.ecm` files of animated models. */
  models: string[];
  /** `.bmd` files of buildings of all maps. */
  buildings: string[];
}

export function findAddableFiles(pkg: PackageView): AddableFiles {
  return {
    models: pkg.list('models/').filter((path) => /\.ecm$/i.test(path)),
    buildings: pkg.list('litmodels/').filter((path) => /\.bmd$/i.test(path)),
  };
}

export interface ClientFiles {
  /** By lowercase map name, sorted. Only maps that have a terrain and a scene. */
  maps: Map<string, MapFiles>;
  packages: PackageDrop[];
}

/** Find maps and the archives they need among the files of a game folder. */
export function findClientFiles(files: Iterable<File>): ClientFiles {
  return sortFiles(Array.from(files, (file) => [file.webkitRelativePath || file.name, file]));
}

async function list(folder: FileSystemDirectoryHandle) {
  const files: FileSystemFileHandle[] = [];
  const folders = new Map<string, FileSystemDirectoryHandle>();
  for await (const entry of folder.values()) {
    if (entry.kind === 'file') files.push(entry);
    else folders.set(entry.name.toLowerCase(), entry);
  }
  return { files, folders };
}

/**
 * Like `findClientFiles`, but goes only into `maps/`, as an unpacked client has hundreds of thousands
 * of other files. The folder may also be the parent of `element` or `maps` itself.
 */
export async function readClientFolder(
  folder: FileSystemDirectoryHandle,
  onProgress: (mapsRead: number, maps: number) => void,
): Promise<ClientFiles> {
  let root = await list(folder);
  const element = root.folders.get('element');
  if (element && !root.folders.has('maps')) root = await list(element);
  const mapsFolder = root.folders.get('maps') ?? (folder.name.toLowerCase() === 'maps' ? folder : null);

  const read = (path: string, handles: FileSystemFileHandle[]) => Promise.all(
    handles.map(async (handle): Promise<[string, File]> => [path + handle.name, await handle.getFile()]),
  );
  const files = await read('', root.files);
  const maps = mapsFolder ? [...(await list(mapsFolder)).folders] : [];
  for (const [i, [name, map]] of maps.entries()) {
    onProgress(i, maps.length);
    const own = await list(map);
    files.push(...await read(`maps/${name}/`, own.files));
    const data = own.folders.get('bsdata');
    if (data) files.push(...await read(`maps/${name}/bsdata/`, (await list(data)).files));
  }
  return sortFiles(files);
}

function sortFiles(files: Iterable<[path: string, file: File]>): ClientFiles {
  const found = new Map<string, MapFiles>();
  const packageFiles: File[] = [];

  for (const [rawPath, file] of files) {
    const path = normalizePath(rawPath);
    const map = path.match(/(?:^|\/)maps\/([^/]+)\/((?:bsdata\/)?[^/]+)$/);
    if (map) {
      const [, name, fileName] = map;
      if (!found.has(name)) found.set(name, new Map());
      found.get(name)!.set(fileName, file);
      continue;
    }
    const archive = path.match(/([^/]+)\.(?:pck|pkx\d*)$/);
    if (archive && PACKAGE_STEMS.has(archive[1])) packageFiles.push(file);
  }

  const maps = [...found]
    .filter(([name, own]) => ['trn2', 'ecwld', 'ecbsd'].every((ext) => own.has(`${name}.${ext}`)))
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
  const packages = classifyMultiPackageDrop(packageFiles);
  if (!packages.ok) throw new Error(packages.error);
  return { maps: new Map(maps), packages: packages.packages };
}

/** Read a file of a map. */
export async function fetchMapFile(file: File | string): Promise<Response> {
  const response = typeof file === 'string' ? await fetch(file) : new Response(file);
  if (!response.ok) throw new Error(`The host replied ${response.status}`);
  return response;
}
