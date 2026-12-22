/** PCK viewer share manifest types (layered on `shared/share/relay.ts`). */

import type { Edge } from '../index/types';
import type { PackageSlot } from '../usePackageSlots';

export const PCK_OP_MANIFEST = 'manifest';
export const PCK_OP_FILE = 'file';
export const PCK_OP_REFS = 'refs';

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
  fileList: string[];
}

export interface PckManifest {
  slots: RemoteSlotMeta[];
  /** Whether the host has reference indexing on, i.e. answers `refs` requests.
   *  Absent in manifests from hosts that predate `refs`. */
  indexingEnabled?: boolean;
}

/** Reply to a `refs` request: the host's index edges for one file. */
export interface PckRefs {
  outgoing: Edge[];
  incoming: Edge[];
}

export function toRemoteSlotMeta(slot: PackageSlot): RemoteSlotMeta {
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
    fileList: slot.fileList,
  };
}

export function buildPckManifest(slots: PackageSlot[], indexingEnabled: boolean): PckManifest {
  return { slots: slots.map(toRemoteSlotMeta), indexingEnabled };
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
    Array.isArray(s.fileList) &&
    s.fileList.every((p) => typeof p === 'string')
  );
}

export function isValidPckManifest(value: unknown): value is PckManifest {
  if (typeof value !== 'object' || value === null) return false;
  const m = value as Record<string, unknown>;
  return (
    Array.isArray(m.slots) &&
    m.slots.every(isValidSlotMeta) &&
    (m.indexingEnabled === undefined || typeof m.indexingEnabled === 'boolean')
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
