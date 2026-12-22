/** PCK viewer share manifest types (layered on `shared/share/relay.ts`). */

import type { PackageSlot } from '../usePackageSlots';

export const PCK_OP_MANIFEST = 'manifest';
export const PCK_OP_FILE = 'file';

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

export function buildPckManifest(slots: PackageSlot[]): PckManifest {
  return { slots: slots.map(toRemoteSlotMeta) };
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
  return Array.isArray(m.slots) && m.slots.every(isValidSlotMeta);
}
