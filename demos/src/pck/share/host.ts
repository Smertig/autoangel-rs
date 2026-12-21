/** Host-side PCK RPC handler registration (read-only access to open slots). */

import { ShareRpcError, type ShareHostSession } from '@shared/share/session';
import { PackageRemovedError, type PackageSlot } from '../usePackageSlots';
import { PCK_METHOD_GET_FILE, type GetFileParams } from './protocol';

export function configurePckShareHost(
  session: ShareHostSession,
  getSlots: () => PackageSlot[],
  getFile: (pkgId: number, path: string) => Promise<Uint8Array>,
): void {
  const fileSetCache = new WeakMap<PackageSlot, Set<string>>();

  const getFileSet = (slot: PackageSlot): Set<string> => {
    let set = fileSetCache.get(slot);
    if (!set) {
      set = new Set(slot.fileList);
      fileSetCache.set(slot, set);
    }
    return set;
  };

  session.registerMethod(PCK_METHOD_GET_FILE, async (rawParams) => {
    const params = rawParams as Partial<GetFileParams> | undefined;
    if (!params || typeof params.pkgId !== 'number' || typeof params.path !== 'string') {
      throw new ShareRpcError('BAD_PROTOCOL', 'Invalid get_file params');
    }

    const slot = getSlots().find((s) => s.pkgId === params.pkgId);
    if (!slot) {
      throw new ShareRpcError('REMOVED', `Package #${params.pkgId} is no longer open`);
    }

    if (!getFileSet(slot).has(params.path)) {
      throw new ShareRpcError('NOT_FOUND', `File not found in ${slot.pckName}: ${params.path}`);
    }

    try {
      const data = await getFile(slot.pkgId, params.path);
      return {
        kind: 'bytes',
        data,
        target: `${slot.pckName}:${params.path}`,
      };
    } catch (err) {
      if (err instanceof PackageRemovedError) {
        throw new ShareRpcError('REMOVED', `Package ${slot.pckName} was closed`);
      }
      throw err;
    }
  });
}
