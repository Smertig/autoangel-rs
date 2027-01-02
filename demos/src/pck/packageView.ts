import { createPackageView, type PackageView } from '@shared/package';
import { normalizePath } from '@shared/util/path';
import type { PackageSlot } from './usePackageSlots';

/** Packages with a file, by its path. */
export type PathIndex = ReadonlyMap<string, ReadonlyArray<{ orig: string; pkgId: number }>>;

/**
 * Items of `slot.fileList` are already in canonical JS form (lowercase + forward-slash),
 * normalized by usePackageSlots at the WASM boundary.
 */
export function indexPaths(slots: readonly PackageSlot[]): PathIndex {
  const byKey = new Map<string, Array<{ orig: string; pkgId: number }>>();
  for (const slot of slots) {
    for (const f of slot.fileList) {
      const entry = { orig: f, pkgId: slot.pkgId };
      const bucket = byKey.get(f);
      if (bucket) bucket.push(entry);
      else byKey.set(f, [entry]);
    }
  }
  return byKey;
}

/** The package that a file is taken from: `pkgId` if it has the file, or else the first one. */
export function packageOf(pathIndex: PathIndex, path: string, pkgId: number | null) {
  const bucket = pathIndex.get(path)!;
  return bucket.find((e) => e.pkgId === pkgId) ?? bucket[0];
}

/** All packages as one; `read` chooses which of them a file is read from. */
export function viewPackages(
  getPathIndex: () => PathIndex,
  read: (path: string) => Promise<Uint8Array>,
): PackageView {
  return createPackageView({
    getData: read,
    resolve: (path) => getPathIndex().get(normalizePath(path))?.[0].orig ?? null,
    list: (prefix) => {
      const key = normalizePath(prefix);
      const out: string[] = [];
      for (const [k, bucket] of getPathIndex()) {
        if (k.startsWith(key)) {
          for (const e of bucket) out.push(e.orig);
        }
      }
      return out;
    },
  });
}
