import { describe, expect, it, vi } from 'vitest';
import { buildTree } from '@shared/components/FileTree';
import { PackageRemovedError, type PackageSlot } from '../../usePackageSlots';
import { createPckRelayHandler } from '../host';
import { isValidPckManifest } from '../protocol';

function makeSlot(overrides: Partial<PackageSlot> = {}): PackageSlot {
  const fileList = overrides.fileList ?? ['models\\sword.ecm', 'textures\\blade.dds'];
  return {
    pkgId: 1,
    stem: 'models',
    colorIndex: 0,
    color: '#ff0000',
    version: 0x20002,
    fileCount: fileList.length,
    pckName: 'models.pck',
    pckSize: 1024,
    fileId: 'fp-1',
    fileList,
    tree: buildTree(fileList),
    ...overrides,
  };
}

describe('createPckRelayHandler', () => {
  it('serves manifest and allowed files, rejecting invalid/missing/closed requests', async () => {
    let slots = [makeSlot()];
    const getFile = vi.fn(async (_pkgId: number, path: string) =>
      path === 'models\\sword.ecm' ? new Uint8Array([1, 2, 3]) : new Uint8Array([4]),
    );
    const handler = createPckRelayHandler(() => slots, getFile);
    const signal = new AbortController().signal;

    const manifestRes = await handler('manifest', {}, signal);
    expect(manifestRes.status).toBe(200);
    const parsed = JSON.parse(String(manifestRes.body)) as unknown;
    expect(isValidPckManifest(parsed)).toBe(true);

    const fileRes = await handler('file', { pkgId: '1', path: 'models\\sword.ecm' }, signal);
    expect(fileRes.status).toBe(200);
    expect(Array.from(fileRes.body as Uint8Array)).toEqual([1, 2, 3]);
    expect(fileRes.target).toBe('models.pck:models\\sword.ecm');

    const missing = await handler('file', { pkgId: '1', path: 'secret.txt' }, signal);
    expect(missing.status).toBe(404);
    expect(getFile).toHaveBeenCalledTimes(1);

    const badParams = await handler('file', { pkgId: 'nope', path: 'x' }, signal);
    expect(badParams.status).toBe(400);

    const unknownOp = await handler('write', {}, signal);
    expect(unknownOp.status).toBe(404);

    // Simulate slot closed while reading.
    getFile.mockRejectedValueOnce(new PackageRemovedError('gone'));
    const removedWhileReading = await handler('file', { pkgId: '1', path: 'models\\sword.ecm' }, signal);
    expect(removedWhileReading.status).toBe(410);

    slots = [];
    const closed = await handler('file', { pkgId: '1', path: 'models\\sword.ecm' }, signal);
    expect(closed.status).toBe(410);
  });
});
