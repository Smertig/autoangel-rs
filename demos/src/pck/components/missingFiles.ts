import { normalizePath } from '@shared/util/path';
import type { MissingFile } from '@shared/util/collect-dependencies';
import type { PackageView } from '@shared/package';

export interface MissingGroup {
  /** Archive to open to get the files; `null` when they should be in an open one. */
  archive: string | null;
  files: MissingFile[];
}

/** Archives are named after the top directory of the files in them. */
const topDir = (path: string): string => normalizePath(path).split('/', 1)[0];

/** Group missing files by the archive that is not open, the rest last. */
export function groupMissing(missing: readonly MissingFile[], pkg: PackageView): MissingGroup[] {
  const isOpen = new Map<string, boolean>();
  const groups = new Map<string | null, MissingFile[]>();
  for (const file of missing) {
    const dirs = file.candidates.map(topDir);
    for (const dir of dirs) {
      if (!isOpen.has(dir)) isOpen.set(dir, pkg.list(dir + '/').length > 0);
    }
    // The last candidate has the most complete path: see `skinCandidates`.
    const archive = dirs.some((dir) => isOpen.get(dir)) ? null : `${dirs[dirs.length - 1]}.pck`;
    groups.set(archive, [...(groups.get(archive) ?? []), file]);
  }
  return [...groups]
    .map(([archive, files]) => ({ archive, files }))
    .sort((a, b) => Number(a.archive === null) - Number(b.archive === null));
}
