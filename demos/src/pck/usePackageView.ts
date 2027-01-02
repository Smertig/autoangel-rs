import { useCallback, useMemo, useRef } from 'react';
import type { PackageView } from '@shared/package';
import { mergePackageTrees } from './merge-tree';
import { indexPaths, packageOf, viewPackages } from './packageView';
import { PackageRemovedError, type PackageSlot } from './usePackageSlots';

/**
 * Derives merged tree, slot lookup, canonical path index, and a stable
 * `PackageView` from any slot source (local workers or remote P2P guest).
 */
export function usePackageView(
  slots: PackageSlot[],
  selectedPkgId: number | null,
  getFile: (pkgId: number, path: string) => Promise<Uint8Array>,
) {
  const mergedTree = useMemo(
    () =>
      slots.length === 0
        ? null
        : mergePackageTrees(slots.map((s) => ({ tree: s.tree, pkgIndex: s.pkgId }))),
    [slots],
  );

  const slotLookup = useMemo(
    () => new Map(slots.map((s) => [s.pkgId, s])),
    [slots],
  );

  const pathIndex = useMemo(() => indexPaths(slots), [slots]);

  // Stable across renders so viewers don't re-fire effects on selection changes.
  const pathIndexRef = useRef(pathIndex);
  pathIndexRef.current = pathIndex;
  const selectedPkgIdRef = useRef(selectedPkgId);
  selectedPkgIdRef.current = selectedPkgId;
  const getFileRef = useRef(getFile);
  getFileRef.current = getFile;

  const readsRef = useRef({ pending: 0, lastEnd: 0 });
  const createView = useCallback(
    (getPkgId: () => number | null): PackageView =>
      viewPackages(() => pathIndexRef.current, async (path) => {
        const sel = getPkgId();
        if (sel === null) throw new PackageRemovedError();
        const hit = packageOf(pathIndexRef.current, path, sel);
        const reads = readsRef.current;
        reads.pending++;
        try {
          return await getFileRef.current(hit.pkgId, hit.orig);
        } finally {
          reads.pending--;
          reads.lastEnd = performance.now();
        }
      }),
    [],
  );
  const pkg = useMemo(() => createView(() => selectedPkgIdRef.current), [createView]);
  /** A view like `pkg` for a file that is not the selected one. */
  const viewFrom = useCallback((pkgId: number) => createView(() => pkgId), [createView]);
  /** For how long, in ms, no file has been read: viewers do not tell when they have loaded everything. */
  const getReadIdleTime = useCallback(() => {
    const { pending, lastEnd } = readsRef.current;
    return pending > 0 ? 0 : performance.now() - lastEnd;
  }, []);

  return { mergedTree, slotLookup, pathIndex, pkg, viewFrom, getReadIdleTime };
}
