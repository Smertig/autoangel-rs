import type { PackageView } from '@shared/package';
import { normalizePath } from '@shared/util/path';
import type { MapHistory } from './types';

/** New files that the steps in effect brought, by normalized paths. */
export function addedFiles({ steps, position }: MapHistory): ReadonlyMap<string, Blob> {
  return new Map(steps.slice(0, position).flatMap(({ files = [] }) => files.map(({ path, data }) => [path, data])));
}

/** The archives as if they had the added files too. */
export function withAddedFiles(pkg: PackageView, getFiles: () => ReadonlyMap<string, Blob>): PackageView {
  const resolve = (path: string) => {
    const normalized = normalizePath(path);
    return getFiles().has(normalized) ? normalized : pkg.resolve(path);
  };
  return {
    async read(path) {
      const file = getFiles().get(normalizePath(path));
      return file ? new Uint8Array(await file.arrayBuffer()) : pkg.read(path);
    },
    resolve,
    list: (prefix) => [...pkg.list(prefix), ...[...getFiles().keys()].filter((path) => path.startsWith(normalizePath(prefix)))],
    resolveEngine(rawPath, prefixes) {
      for (const prefix of prefixes) {
        const path = resolve(prefix + rawPath);
        if (path) return path;
      }
      return null;
    },
  };
}
