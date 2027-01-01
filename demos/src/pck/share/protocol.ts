/** PCK viewer share manifest types (layered on `shared/share/relay.ts`). */

import type { Edge } from '../index/types';
import type { PackageSlot } from '../usePackageSlots';

export const PCK_OP_MANIFEST = 'manifest';
export const PCK_OP_FILE_LIST = 'file-list';
export const PCK_OP_FILE = 'file';
export const PCK_OP_REFS = 'refs';

/**
 * `manifest` query asking the host to leave file lists out, as the guest gets each one through
 * `file-list`. Hosts and guests that predate `file-list` ignore or omit it and keep working
 * with the lists inside the manifest.
 */
export const MANIFEST_WITHOUT_LISTS = { lists: 'separate' } as const;

export interface RemoteSlotMeta {
  pkgId: number;
  stem: string;
  colorIndex: number;
  color: string;
  version: number;
  fileCount: number;
  pckName: string;
  pckSize: number;
  fileId: string;
  /** Present unless the guest asked for {@link MANIFEST_WITHOUT_LISTS}. */
  fileList?: string[];
}

export interface PckManifest {
  slots: RemoteSlotMeta[];
  /** Whether the host has reference indexing on, i.e. answers `refs` requests.
   *  Absent in manifests from hosts that predate `refs`. */
  indexingEnabled?: boolean;
  /** Changes when the host edits files, so that a guest reads the open file again.
   *  Absent while nothing is edited. */
  revision?: number;
}

/** Reply to a `refs` request: the host's index edges for one file. */
export interface PckRefs {
  outgoing: Edge[];
  incoming: Edge[];
}

export function toRemoteSlotMeta(slot: PackageSlot, withList: boolean): RemoteSlotMeta {
  return {
    pkgId: slot.pkgId,
    stem: slot.stem,
    colorIndex: slot.colorIndex,
    color: slot.color,
    version: slot.version,
    fileCount: slot.fileCount,
    pckName: slot.pckName,
    pckSize: slot.pckSize,
    fileId: slot.fileId,
    fileList: withList ? slot.fileList : undefined,
  };
}

export function buildPckManifest(
  slots: PackageSlot[],
  indexingEnabled: boolean,
  withLists: boolean,
  revision: number,
): PckManifest {
  return {
    slots: slots.map((s) => toRemoteSlotMeta(s, withLists)),
    indexingEnabled,
    revision: revision || undefined,
  };
}

export function isValidFileList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((p) => typeof p === 'string');
}

function isValidSlotMeta(value: unknown): value is RemoteSlotMeta {
  if (typeof value !== 'object' || value === null) return false;
  const s = value as Record<string, unknown>;
  return (
    typeof s.pkgId === 'number' &&
    Number.isSafeInteger(s.pkgId) &&
    typeof s.stem === 'string' &&
    typeof s.colorIndex === 'number' &&
    Number.isSafeInteger(s.colorIndex) &&
    typeof s.color === 'string' &&
    typeof s.version === 'number' &&
    typeof s.fileCount === 'number' &&
    typeof s.pckName === 'string' &&
    typeof s.pckSize === 'number' &&
    typeof s.fileId === 'string' &&
    (s.fileList === undefined || isValidFileList(s.fileList))
  );
}

export function isValidPckManifest(value: unknown): value is PckManifest {
  if (typeof value !== 'object' || value === null) return false;
  const m = value as Record<string, unknown>;
  return (
    Array.isArray(m.slots) &&
    m.slots.every(isValidSlotMeta) &&
    (m.indexingEnabled === undefined || typeof m.indexingEnabled === 'boolean') &&
    (m.revision === undefined || typeof m.revision === 'number')
  );
}

function isValidEdge(value: unknown): value is Edge {
  if (typeof value !== 'object' || value === null) return false;
  const e = value as Record<string, unknown>;
  return (
    typeof e.fromPkgId === 'number' &&
    typeof e.fromPath === 'string' &&
    typeof e.fromName === 'string' &&
    typeof e.kind === 'string' &&
    typeof e.raw === 'string' &&
    Array.isArray(e.candidates) &&
    e.candidates.every((c) => typeof c === 'string') &&
    (e.resolved === null || typeof e.resolved === 'string')
  );
}

export function isValidPckRefs(value: unknown): value is PckRefs {
  if (typeof value !== 'object' || value === null) return false;
  const r = value as Record<string, unknown>;
  return (
    Array.isArray(r.outgoing) &&
    r.outgoing.every(isValidEdge) &&
    Array.isArray(r.incoming) &&
    r.incoming.every(isValidEdge)
  );
}
