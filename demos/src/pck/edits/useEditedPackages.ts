import { useCallback, useMemo, useRef } from 'react';
import { buildTree } from '@shared/components/FileTree';
import type { PackageSlot } from '../usePackageSlots';
import type { Changes, FileChange } from './types';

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

/** What of `changes` affects file lists. */
function listChangesKey(changes: Changes): string {
  const out: string[][] = [];
  for (const [fileId, ofPackage] of changes) {
    for (const [path, { status }] of ofPackage) {
      if (status !== 'modified') out.push([fileId, status, path]);
    }
  }
  return out.length > 0 ? JSON.stringify(out.sort()) : '';
}

/** Applies `changes` to what is read from the packages. */
export function useEditedPackages(
  slots: PackageSlot[],
  getFile: (pkgId: number, path: string) => Promise<Uint8Array>,
  changes: Changes,
) {
  // Lists of large packages take a while to rebuild, so not when only contents change.
  const listKey = useMemo(() => listChangesKey(changes), [changes]);
  const editedSlots = useMemo(
    () =>
      slots.map((slot) => {
        const ofPackage = changes.get(slot.fileId);
        return ofPackage ? editSlot(slot, ofPackage) : slot;
      }),
    // `listKey` stands for `changes`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [slots, listKey],
  );

  // Share guests keep a file list as long as its `fileId` is the same.
  const sharedSlots = useMemo(
    () =>
      editedSlots.map((slot, i) =>
        slot === slots[i] ? slot : { ...slot, fileId: `${slot.fileId}|${listKey}` },
      ),
    [editedSlots, slots, listKey],
  );

  const ref = useRef({ slots, changes });
  ref.current = { slots, changes };

  const getEditedFile = useCallback(
    async (pkgId: number, path: string): Promise<Uint8Array> => {
      const slot = ref.current.slots.find((s) => s.pkgId === pkgId);
      const change = slot && ref.current.changes.get(slot.fileId)?.get(path);
      if (!change) return getFile(pkgId, path);
      if (change.status === 'deleted') throw new Error(`File is deleted: ${path}`);
      return new Uint8Array(await change.content.arrayBuffer());
    },
    [getFile],
  );

  return { editedSlots, sharedSlots, getEditedFile };
}
