import type { Patch } from '../../types/autoangel';
import type { PackageSlot } from '../usePackageSlots';
import { normalizePath } from '@shared/util/path';
import { rootOf } from './newPath';
import { changeTo, type Changes, type FileChange, type StepFile } from './types';

/** What a patch does to one file of the open packages. */
export type PlannedFile = {
  path: string;
  status: FileChange['status'];
} & (
  | { outcome: 'ready'; step: StepFile }
  /** Would overwrite or delete a file that is not the one the patch was made for. */
  | { outcome: 'conflict'; step: StepFile }
  /** The file is already as after the patch. */
  | { outcome: 'done' }
  | { outcome: 'impossible'; reason: string }
);

/** The packages as they are now, with the edits. */
export interface EditedPackages {
  slots: PackageSlot[];
  /** Packages with a file, by its path. */
  pathIndex: ReadonlyMap<string, ReadonlyArray<{ pkgId: number }>>;
  changes: Changes;
  getFile: (pkgId: number, path: string) => Promise<Uint8Array>;
}

/**
 * Packages that the patch can be for, by root folder. Patches do not name packages, so there may
 * be several, e.g. the same one from two clients.
 */
export function findTargets(
  patch: Patch,
  { slots, changes }: EditedPackages,
): Map<string, PackageSlot[]> {
  const roots = new Set(patch.files().map((f) => rootOf(normalizePath(f.path))));
  return new Map([...roots].map((root) => [
    root,
    slots.filter((slot) => {
      // All files of a package may be deleted.
      const anyPath = slot.fileList[0] ?? changes.get(slot.fileId)?.keys().next().value;
      return anyPath !== undefined && rootOf(anyPath) === root;
    }),
  ]));
}

/** Compare every file of a patch with the packages. Changes nothing. */
export async function planPatch(
  patch: Patch,
  { pathIndex, changes, getFile }: EditedPackages,
  /** The package to change by root folder. */
  targets: ReadonlyMap<string, PackageSlot | undefined>,
  signal: AbortSignal,
): Promise<PlannedFile[]> {
  const plan = new Map<string, PlannedFile>();
  for (const { path: patchPath, old_hash, new_hash } of patch.files()) {
    signal.throwIfAborted();
    const path = normalizePath(patchPath);
    // Git tells apart paths that differ only in case, packages do not.
    if (plan.has(path)) throw new Error(`The patch changes ${path} twice.`);
    const status = old_hash === undefined ? 'added' : new_hash === undefined ? 'deleted' : 'modified';

    const check = async (): Promise<PlannedFile> => {
      const slot = targets.get(rootOf(path));
      if (!slot) {
        return { path, status, outcome: 'impossible', reason: `No open package has the folder ${rootOf(path)}` };
      }
      const exists = pathIndex.get(path)?.some((e) => e.pkgId === slot.pkgId) ?? false;
      const before = exists ? await getFile(slot.pkgId, path) : undefined;
      const state = patch.state(patchPath, before);
      if (state === 'new') return { path, status, outcome: 'done' };
      const after = status === 'deleted'
        ? null
        // An added file is in the patch as a whole, so it does not matter what there is now.
        : patch.apply(patchPath, status === 'added' ? undefined : before)!;
      const content = after && new Blob([after as Uint8Array<ArrayBuffer>]);
      const change = changeTo(content, exists, changes.get(slot.fileId)?.get(path));
      return {
        path,
        status,
        outcome: status !== 'modified' && state === 'other' ? 'conflict' : 'ready',
        step: { fileId: slot.fileId, path, change },
      };
    };

    plan.set(path, await check().catch((e: unknown): PlannedFile => {
      const message = e instanceof Error ? e.message : String(e);
      // The first line of the library only names the file, the rest are details of the second one.
      const [title, reason = title] = message.split('\n');
      return { path, status, outcome: 'impossible', reason };
    }));
  }
  return [...plan.values()];
}
