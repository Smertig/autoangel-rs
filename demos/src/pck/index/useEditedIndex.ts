import { useCallback, useEffect, useState } from 'react';
import { getExtension } from '@shared/util/files';
import type { AutoangelModule } from '../../types/autoangel';
import type { Changes } from '../edits/types';
import { EXTRACTOR_LOADERS } from './extractors';
import { refsToEdges, resolveCandidates } from './resolver';
import type { Edge } from './types';
import type { FileIndexApi } from './useFileIndex';

type Lookup = Pick<FileIndexApi, 'getOutgoing' | 'getIncoming'>;

/** References found in the contents of changed files. */
async function extractEdges(
  changes: Changes,
  slots: ReadonlyArray<{ pkgId: number; fileId: string }>,
  pathIndex: Map<string, string>,
  wasm: AutoangelModule,
): Promise<Edge[]> {
  const extractors = await Promise.all(EXTRACTOR_LOADERS.map((load) => load()));
  const edges: Edge[] = [];
  for (const { pkgId, fileId } of slots) {
    for (const [path, change] of changes.get(fileId) ?? []) {
      const extractor = extractors.find((e) => e.ext === getExtension(path));
      if (change.status === 'deleted' || !extractor) continue;
      try {
        const data = new Uint8Array(await change.content.arrayBuffer());
        const refs = extractor.extract(data, path, wasm);
        edges.push(...refsToEdges(refs, { pkgId, path, name: extractor.name }, () => pathIndex));
      } catch (e) {
        console.warn('Failed to index the changed file', path, e);
      }
    }
  }
  return edges.map((e) => ({ ...e, resolved: resolveCandidates(e.candidates, pathIndex) }));
}

/**
 * The index of the original archives with the references of changed files replaced by those of
 * their new contents.
 */
export function useEditedIndex(
  index: Lookup,
  changes: Changes,
  slots: ReadonlyArray<{ pkgId: number; fileId: string }>,
  pathIndex: Map<string, string>,
  /** `null` while the index is off. */
  wasm: AutoangelModule | null,
): Lookup {
  const [edges, setEdges] = useState<Edge[]>([]);
  useEffect(() => {
    if (!wasm || changes.size === 0) {
      setEdges([]);
      return;
    }
    let cancelled = false;
    void extractEdges(changes, slots, pathIndex, wasm).then((found) => {
      if (!cancelled) setEdges(found);
    });
    return () => { cancelled = true; };
  }, [changes, slots, pathIndex, wasm]);

  const { getOutgoing, getIncoming } = index;
  const overlay = useCallback(
    (original: Edge[], matches: (e: Edge) => boolean): Edge[] => {
      if (changes.size === 0) return original;
      const changed = new Set(
        slots.flatMap(({ pkgId, fileId }) =>
          [...(changes.get(fileId)?.keys() ?? [])].map((path) => `${pkgId}:${path}`)),
      );
      return [
        ...original.filter((e) => !changed.has(`${e.fromPkgId}:${e.fromPath}`)),
        ...edges.filter(matches),
      ];
    },
    [changes, slots, edges],
  );

  return {
    getOutgoing: useCallback(
      (path) => overlay(getOutgoing(path), (e) => e.fromPath === path),
      [overlay, getOutgoing],
    ),
    getIncoming: useCallback(
      (path) => overlay(getIncoming(path), (e) => e.resolved === path),
      [overlay, getIncoming],
    ),
  };
}
