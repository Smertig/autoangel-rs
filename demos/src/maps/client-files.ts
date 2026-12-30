import { classifyMultiPackageDrop, type PackageDrop } from '@shared/util/files';
import { normalizePath } from '@shared/util/path';

/** Archives with building models, their textures, the ground's, trees, grass, effects and animated models. */
const PACKAGE_STEMS = new Set(['litmodels', 'building', 'buildings', 'textures', 'trees', 'grasses', 'gfx', 'models']);

/** Files of one map, or their URLs when a host shares it, by lowercase name, e.g. `world.ecwld`
 * or `bsdata/1.dat`. */
export type MapFiles = Map<string, File | string>;

export interface ClientFiles {
  /** By lowercase map name, sorted. Only maps that have a terrain and a scene. */
  maps: Map<string, MapFiles>;
  packages: PackageDrop[];
}

/** Find maps and the archives they need among the files of a game folder. */
export function findClientFiles(files: Iterable<File>): ClientFiles {
  const found = new Map<string, MapFiles>();
  const packageFiles: File[] = [];

  for (const file of files) {
    const path = normalizePath(file.webkitRelativePath || file.name);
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
