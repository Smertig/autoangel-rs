/**
 * Edits of the files of one set of packages: a history of steps on top of the original archives,
 * which are never changed.
 */

/** How a file differs from the original archive. */
export type FileChange =
  | { status: 'added' | 'modified'; content: Blob }
  | { status: 'deleted' };

export interface StepFile {
  /** Package the file is in, see `PackageSlot.fileId`. */
  fileId: string;
  path: string;
  /** What the file is after the step; `null` is for the same as in the original archive. */
  change: FileChange | null;
}

export interface EditStep {
  at: number;
  /** What was done, e.g. `Replaced sword.ecm`. */
  title: string;
  /** Made by an AI agent, which may undo only its own steps. */
  byAgent?: boolean;
  files: StepFile[];
}

export interface EditHistory {
  steps: EditStep[];
  /** How many of `steps` are in effect; the ones after them are undone. */
  position: number;
}

/** Differences from the original archives: `fileId` of the package → path → change. */
export type Changes = ReadonlyMap<string, ReadonlyMap<string, FileChange>>;

export const NO_HISTORY: EditHistory = { steps: [], position: 0 };
export const NO_CHANGES: Changes = new Map();

/** The change that gives a file new contents, or deletes it with `null`. */
export function changeTo(
  content: Blob | null,
  /** Whether the file exists now, with `current` in effect. */
  exists: boolean,
  current: FileChange | undefined,
): FileChange | null {
  const isInOriginal = current ? current.status !== 'added' : exists;
  if (content) return { status: isInOriginal ? 'modified' : 'added', content };
  return isInOriginal ? { status: 'deleted' } : null;
}

/** Add a step after the current one, dropping the undone ones. */
export function addStep({ steps, position }: EditHistory, step: EditStep): EditHistory {
  return { steps: [...steps.slice(0, position), step], position: position + 1 };
}

export function currentChanges({ steps, position }: EditHistory): Changes {
  const out = new Map<string, Map<string, FileChange>>();
  for (const { files } of steps.slice(0, position)) {
    for (const { fileId, path, change } of files) {
      const ofPackage = out.get(fileId) ?? new Map<string, FileChange>();
      if (change) ofPackage.set(path, change);
      else ofPackage.delete(path);
      if (ofPackage.size > 0) out.set(fileId, ofPackage);
      else out.delete(fileId);
    }
  }
  return out;
}

export function countChanges(changes: Changes): Record<FileChange['status'], number> & { total: number } {
  const counts = { added: 0, modified: 0, deleted: 0, total: 0 };
  for (const ofPackage of changes.values()) {
    for (const { status } of ofPackage.values()) {
      counts[status]++;
      counts.total++;
    }
  }
  return counts;
}
