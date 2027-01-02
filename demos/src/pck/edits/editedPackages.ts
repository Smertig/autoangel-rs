/** Open packages with the edits in effect. */

import { buildTree } from '@shared/components/FileTree';
import { indexPaths, packageOf, type PathIndex } from '../packageView';
import type { PackageSlot } from '../usePackageSlots';
import { changeTo, type Changes, type FileChange, type StepFile } from './types';

/** The original archives and how to read them. */
export interface Originals {
  slots: PackageSlot[];
  getFile: (pkgId: number, path: string) => Promise<Uint8Array>;
}

/** The packages as they are now, with the edits. */
export interface EditedPackages extends Originals {
  pathIndex: PathIndex;
  changes: Changes;
}

/**
 * A package with added files and without deleted ones. Its tree still has the deleted files,
 * which are shown as such.
 */
export function editSlot(slot: PackageSlot, changes: ReadonlyMap<string, FileChange>): PackageSlot {
  const added: string[] = [];
  const deleted = new Set<string>();
  for (const [path, { status }] of changes) {
    if (status === 'added') added.push(path);
    else if (status === 'deleted') deleted.add(path);
  }
  if (added.length === 0 && deleted.size === 0) return slot;
  return {
    ...slot,
    fileList: [...slot.fileList.filter((p) => !deleted.has(p)), ...added],
    fileCount: slot.fileCount + added.length - deleted.size,
    tree: added.length > 0 ? buildTree([...slot.fileList, ...added]) : slot.tree,
  };
}

/** Read a file with `changes` in effect; `getFile` reads the original ones. */
export async function readEdited(
  slots: readonly PackageSlot[], changes: Changes, getFile: Originals['getFile'], pkgId: number, path: string,
): Promise<Uint8Array> {
  const slot = slots.find((s) => s.pkgId === pkgId);
  const change = slot && changes.get(slot.fileId)?.get(path);
  if (!change) return getFile(pkgId, path);
  if (change.status === 'deleted') throw new Error(`File is deleted: ${path}`);
  return new Uint8Array(await change.content.arrayBuffer());
}

/** The original packages with `changes`, which the page may not show now. */
export function editPackages({ slots, getFile }: Originals, changes: Changes): EditedPackages {
  const edited = slots.map((slot) => editSlot(slot, changes.get(slot.fileId) ?? new Map()));
  return {
    slots: edited,
    pathIndex: indexPaths(edited),
    changes,
    getFile: (pkgId: number, path: string) => readEdited(slots, changes, getFile, pkgId, path),
  };
}

/** New contents of existing files, as the files of one step. */
export function toStepFiles(
  files: ReadonlyMap<string, Uint8Array>,
  { slots, pathIndex, changes }: Pick<EditedPackages, 'slots' | 'pathIndex' | 'changes'>,
  /** The package to prefer if several have the same file. */
  pkgId: number | null,
): StepFile[] {
  return [...files].map(([path, data]) => {
    const { fileId } = slots.find((s) => s.pkgId === packageOf(pathIndex, path, pkgId).pkgId)!;
    const content = new Blob([data as Uint8Array<ArrayBuffer>]);
    return { fileId, path, change: changeTo(content, true, changes.get(fileId)?.get(path)) };
  });
}
