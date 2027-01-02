import type { Patch } from '../../types/autoangel';
import type { PackageSlot } from '../usePackageSlots';
import { normalizePath } from '@shared/util/path';
import type { EditedPackages } from './editedPackages';
import { rootOf } from './newPath';
import { changeTo, type FileChange, type StepFile } from './types';

/** What a patch does to one file; `step` is what to do to apply it. */
export type PlannedFile<Step = StepFile> = {
  path: string;
  status: FileChange['status'];
} & (
  | { outcome: 'ready'; step: Step }
  /** Would overwrite or delete a file that is not the one the patch was made for. */
  | { outcome: 'conflict'; step: Step }
  /** The file is already as after the patch. */
  | { outcome: 'done' }
  | { outcome: 'impossible'; reason: string }
);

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
export function planPatch(
  patch: Patch,
  { pathIndex, changes, getFile }: EditedPackages,
  /** The package to change by root folder. */
  targets: ReadonlyMap<string, PackageSlot | undefined>,
  signal: AbortSignal,
): Promise<PlannedFile[]> {
  return comparePatch(patch, async (path) => {
    const slot = targets.get(rootOf(path));
    if (!slot) throw new Error(`No open package has the folder ${rootOf(path)}`);
    const exists = pathIndex.get(path)?.some((e) => e.pkgId === slot.pkgId) ?? false;
    return {
      before: exists ? await getFile(slot.pkgId, path) : undefined,
      toStep: (content) => ({
        fileId: slot.fileId,
        path,
        change: changeTo(content, exists, changes.get(slot.fileId)?.get(path)),
      }),
    };
  }, signal);
}

/** Compare every file of a patch with the one that `find` returns; its errors are of that file only. */
export async function comparePatch<Step>(
  patch: Patch,
  find: (path: string) => Promise<{
    /** `undefined` if there is no such file. */
    before: Uint8Array | undefined;
    /** `null` is for deleting the file. */
    toStep: (content: Blob | null) => Step;
  }>,
  signal: AbortSignal,
): Promise<PlannedFile<Step>[]> {
  const plan = new Map<string, PlannedFile<Step>>();
  for (const { path: patchPath, old_hash, new_hash } of patch.files()) {
    signal.throwIfAborted();
    const path = normalizePath(patchPath);
    // Git tells apart paths that differ only in case, packages and Windows do not.
    if (plan.has(path)) throw new Error(`The patch changes ${path} twice.`);
    const status = old_hash === undefined ? 'added' : new_hash === undefined ? 'deleted' : 'modified';

    const check = async (): Promise<PlannedFile<Step>> => {
      const { before, toStep } = await find(path);
      const state = patch.state(patchPath, before);
      if (state === 'new') return { path, status, outcome: 'done' };
      const after = status === 'deleted'
        ? null
        // An added file is in the patch as a whole, so it does not matter what there is now.
        : patch.apply(patchPath, status === 'added' ? undefined : before)!;
      return {
        path,
        status,
        outcome: status !== 'modified' && state === 'other' ? 'conflict' : 'ready',
        step: toStep(after && new Blob([after as Uint8Array<ArrayBuffer>])),
      };
    };

    plan.set(path, await check().catch((e: unknown): PlannedFile<Step> => {
      const message = e instanceof Error ? e.message : String(e);
      // The first line of the library only names the file, the rest are details of the second one.
      const [title, reason = title] = message.split('\n');
      return { path, status, outcome: 'impossible', reason };
    }));
  }
  return [...plan.values()];
}

export type Outcome<Step, O> = Extract<PlannedFile<Step>, { outcome: O }>;

/** Divide the planned files into those to change and those that are left out. */
export function chooseFiles<Step>(
  planned: readonly PlannedFile<Step>[],
  /** Paths of the conflicts to change too. */
  accepted: ReadonlySet<string>,
) {
  const isLeft = (f: PlannedFile<Step>) =>
    f.outcome === 'impossible' || (f.outcome === 'conflict' && !accepted.has(f.path));
  return {
    applied: planned.filter((f) => 'step' in f && !isLeft(f)) as Outcome<Step, 'ready' | 'conflict'>[],
    skipped: planned.filter(isLeft),
  };
}

/** E.g. `Pasted sword.ecm · 2 skipped`. */
export const patchStepTitle = (done: string, name: string, skipped: number) =>
  `${done} ${name}${skipped > 0 ? ` \u00b7 ${skipped} skipped` : ''}`;
