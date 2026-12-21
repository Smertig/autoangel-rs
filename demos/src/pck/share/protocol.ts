/** PCK viewer share protocol types (layered on `shared/share/session.ts`). */

import type { ShareAppId } from '@shared/share/session';
import type { PackageSlot } from '../usePackageSlots';

export const PCK_SHARE_APP: ShareAppId = 'pck';
export const PCK_EVENT_MANIFEST = 'manifest';
export const PCK_METHOD_GET_FILE = 'get_file';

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
  seq: number;
  slots: RemoteSlotMeta[];
}

export interface GetFileParams {
  pkgId: number;
  path: string;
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

export function buildPckManifest(seq: number, slots: PackageSlot[]): PckManifest {
  return { seq, slots: slots.map(toRemoteSlotMeta) };
}
