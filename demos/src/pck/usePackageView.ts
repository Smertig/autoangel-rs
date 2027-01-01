import { useCallback, useMemo, useRef } from 'react';
import { createPackageView, type PackageView } from '@shared/package';
import { normalizePath } from '@shared/util/path';
import { mergePackageTrees } from './merge-tree';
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

  // `slot.fileList` items are already in canonical JS form (lowercase +
  // forward-slash), normalized by usePackageSlots at the WASM boundary.
  const pathIndex = useMemo(() => {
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
  }, [slots]);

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
      createPackageView({
        getData: async (canonicalPath) => {
          const sel = getPkgId();
          if (sel === null) throw new PackageRemovedError();
          const bucket = pathIndexRef.current.get(canonicalPath)!;
          const hit = bucket.find((e) => e.pkgId === sel) ?? bucket[0];
          const reads = readsRef.current;
          reads.pending++;
          try {
            return await getFileRef.current(hit.pkgId, hit.orig);
          } finally {
            reads.pending--;
            reads.lastEnd = performance.now();
          }
        },
        resolve: (path) => pathIndexRef.current.get(normalizePath(path))?.[0].orig ?? null,
        list: (prefix) => {
          const key = normalizePath(prefix);
          const out: string[] = [];
          for (const [k, bucket] of pathIndexRef.current) {
            if (k.startsWith(key)) {
              for (const e of bucket) out.push(e.orig);
            }
          }
          return out;
        },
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
