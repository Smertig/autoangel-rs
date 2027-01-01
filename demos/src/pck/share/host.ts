/** Host-side PCK HTTP relay handler (read-only access to open slots). */

import type { ShareHostHandler } from '@shared/share/relay';
import { normalizePath } from '@shared/util/path';
import type { FileIndexApi } from '../index/useFileIndex';
import { PackageRemovedError, type PackageSlot } from '../usePackageSlots';
import {
  MANIFEST_WITHOUT_LISTS,
  PCK_OP_FILE,
  PCK_OP_FILE_LIST,
  PCK_OP_MANIFEST,
  PCK_OP_REFS,
  buildPckManifest,
  type PckRefs,
} from './protocol';

/** The part of the host's file index that guests can query. */
export type PckShareIndex = Pick<FileIndexApi, 'getOutgoing' | 'getIncoming'>;

/**
 * @param getIndex Returns the host's file index, or `null` while indexing is off.
 * @param getRevision Changes with the contents of the files, see `PckManifest.revision`.
 */
export function createPckRelayHandler(
  getSlots: () => PackageSlot[],
  getFile: (pkgId: number, path: string) => Promise<Uint8Array>,
  getIndex: () => PckShareIndex | null,
  getRevision: () => number,
): ShareHostHandler {
  const fileSetCache = new WeakMap<PackageSlot, Set<string>>();

  const getFileSet = (slot: PackageSlot): Set<string> => {
    let set = fileSetCache.get(slot);
    if (!set) {
      set = new Set(slot.fileList);
      fileSetCache.set(slot, set);
    }
    return set;
  };

  return async (op, query) => {
    if (op === PCK_OP_MANIFEST) {
      const withLists = query.lists !== MANIFEST_WITHOUT_LISTS.lists;
      const json = JSON.stringify(
        buildPckManifest(getSlots(), getIndex() !== null, withLists, getRevision()),
      );
      return {
        status: 200,
        contentType: 'application/json',
        body: json,
        target: 'package list',
      };
    }

    if (op === PCK_OP_REFS) {
      const path = query.path;
      if (typeof path !== 'string' || !path) {
        return { status: 400, error: 'Invalid refs request parameters', body: null };
      }
      const index = getIndex();
      if (!index) {
        return { status: 404, error: 'Indexing is off on the host', body: null, target: path };
      }
      const key = normalizePath(path);
      const refs: PckRefs = { outgoing: index.getOutgoing(key), incoming: index.getIncoming(key) };
      return {
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(refs),
        target: `references of ${path}`,
      };
    }

    if (op !== PCK_OP_FILE && op !== PCK_OP_FILE_LIST) {
      return { status: 404, error: `Unknown operation: ${op}`, body: null };
    }

    const pkgId = Number(query.pkgId);
    const path = query.path;
    if (!query.pkgId || !Number.isSafeInteger(pkgId) || (op === PCK_OP_FILE && !path)) {
      return { status: 400, error: `Invalid ${op} request parameters`, body: null };
    }

    const slot = getSlots().find((s) => s.pkgId === pkgId);
    if (!slot) {
      return {
        status: 410,
        error: `Package #${pkgId} is no longer open`,
        body: null,
        target: path ? `#${pkgId}:${path}` : `file list of #${pkgId}`,
      };
    }

    if (op === PCK_OP_FILE_LIST) {
      return {
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(slot.fileList),
        target: `file list of ${slot.pckName}`,
      };
    }

    if (!getFileSet(slot).has(path)) {
      return {
        status: 404,
        error: `File not found in ${slot.pckName}: ${path}`,
        body: null,
        target: `${slot.pckName}:${path}`,
      };
    }

    try {
      const data = await getFile(slot.pkgId, path);
      return {
        status: 200,
        contentType: 'application/octet-stream',
        body: data,
        target: `${slot.pckName}:${path}`,
      };
    } catch (err) {
      if (err instanceof PackageRemovedError) {
        return {
          status: 410,
          error: `Package ${slot.pckName} was closed`,
          body: null,
          target: `${slot.pckName}:${path}`,
        };
      }
      throw err;
    }
  };
}
