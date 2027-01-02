import { useCallback, useMemo, useRef } from 'react';
import type { PackageSlot } from '../usePackageSlots';
import { editSlot, readEdited, type Originals } from './editedPackages';
import type { Changes } from './types';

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
  getFile: Originals['getFile'],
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
    (pkgId: number, path: string) =>
      readEdited(ref.current.slots, ref.current.changes, getFile, pkgId, path),
    [getFile],
  );

  return { editedSlots, sharedSlots, getEditedFile };
}
