/**
 * Versions that the user has chosen for the client of a package, kept in the browser by
 * `PackageSlot.fileId`. They are not with the edits, which belong to a whole set of packages.
 */

import { FORMATS, type Versions } from './formats';
import type { PackageSlot } from '../usePackageSlots';

const KEY = 'demos:pckVersions';

type Saved = Record<string, Record<string, number>>;

function read(): Saved {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return saved !== null && typeof saved === 'object' ? (saved as Saved) : {};
  } catch {
    return {};
  }
}

function write(saved: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Without storage they are only asked again.
  }
}

export function savedVersions(slots: readonly PackageSlot[]): Versions {
  const saved = read();
  const out: Record<string, number> = {};
  for (const { fileId } of slots) {
    for (const [ext, version] of Object.entries(saved[fileId] ?? {})) {
      if (Number.isInteger(version)) out[ext] = Math.max(out[ext] ?? 0, version);
    }
  }
  return out;
}

/** Save for the packages that have files of these formats; `null` forgets the version. */
export function saveVersions(
  slots: readonly PackageSlot[],
  versions: Readonly<Record<string, number | null>>,
): void {
  const saved = read();
  for (const { ext } of FORMATS) {
    const version = versions[ext];
    if (version === undefined) continue;
    for (const { fileId, fileList } of slots) {
      if (!fileList.some((p) => p.endsWith(ext))) continue;
      const ofPackage = (saved[fileId] ??= {});
      if (version === null) delete ofPackage[ext];
      else ofPackage[ext] = version;
    }
  }
  write(saved);
}

/** The package is replaced with a new one. */
export function moveSavedVersions(fromFileId: string, toFileId: string): void {
  const { [fromFileId]: versions, ...rest } = read();
  if (versions) write({ ...rest, [toFileId]: versions });
}

export function clearSavedVersions(): void {
  write({});
}
