import { useEffect, useState } from 'react';
import type { PckRefs } from './protocol';

const NO_REFS: PckRefs = { outgoing: [], incoming: [] };

interface Fetched {
  selected: { path: string };
  version: unknown;
  refs: PckRefs;
}

/**
 * References of the guest's selected file, fetched from the host's index once per selection.
 * Keyed on the `selected` object, so selecting the same file again fetches a fresh answer;
 * also refetched when `version` changes (e.g. a new manifest), since the host may have
 * re-resolved its edges. Empty while nothing is selected, indexing is off, a request is
 * pending or has failed.
 */
export function useRemoteRefs(
  getRefs: (path: string, signal?: AbortSignal) => Promise<PckRefs>,
  selected: { path: string } | null,
  enabled: boolean,
  version: unknown,
): PckRefs {
  const [fetched, setFetched] = useState<Fetched | null>(null);

  useEffect(() => {
    if (!enabled || selected === null) return;
    const ctrl = new AbortController();
    getRefs(selected.path, ctrl.signal).then(
      (refs) => {
        if (!ctrl.signal.aborted) setFetched({ selected, version, refs });
      },
      () => {
        // Leave the panel empty; selecting the file again retries.
      },
    );
    return () => ctrl.abort();
  }, [getRefs, selected, enabled, version]);

  // Checked on render, so a new selection never shows the previous file's references.
  return enabled && fetched?.selected === selected && fetched.version === version
    ? fetched.refs
    : NO_REFS;
}
