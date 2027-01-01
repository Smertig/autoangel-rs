// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { buildTree } from '@shared/components/FileTree';
import * as downloadMod from '@shared/util/download';
import type { PackageSlot } from '../usePackageSlots';
import { createPckDebugHandle } from '../usePckDebugHandle';

function makeSlot(pkgId: number, stem: string, files: string[]): PackageSlot {
  return {
    pkgId,
    stem,
    colorIndex: 0,
    color: '#4dabf7',
    fileList: files,
    tree: buildTree(files),
    version: 0x20002,
    fileCount: files.length,
    pckName: `${stem}.pck`,
    pckSize: 1024,
    fileId: `${stem}.pck|1024|0`,
  };
}

describe('createPckDebugHandle', () => {
  it('lists cloned slots, searches safely with limits, and normalizes paths', async () => {
    const slots = [
      makeSlot(1, 'models', ['models/weapon/sword.ecm', 'models/weapon/bow.smd']),
      makeSlot(2, 'gfx', ['gfx/sword_glow.gfx']),
    ];
    const data = new TextEncoder().encode('[Header]\nversion=1');
    const getFile = vi.fn().mockResolvedValue(data);

    const handle = createPckDebugHandle('remote', () => slots, getFile);
    expect(handle.mode).toBe('remote');

    // Mutating returned fileList must not corrupt live slot state.
    const listed = handle.getSlots();
    listed[0].fileList.push('injected.bin');
    expect(slots[0].fileList).toHaveLength(2);

    expect(handle.findFiles('SWORD')).toEqual([
      { pkgId: 1, pckName: 'models.pck', path: 'models/weapon/sword.ecm' },
      { pkgId: 2, pckName: 'gfx.pck', path: 'gfx/sword_glow.gfx' },
    ]);
    expect(handle.findFiles('sword', { pkgId: 2 })).toHaveLength(1);
    expect(handle.findFiles(' .ecm  Sword ').map((f) => f.path)).toEqual(['models/weapon/sword.ecm']);
    expect(handle.findFiles('', { limit: 0 })).toEqual([]);
    expect(handle.findFiles('', { limit: -5 })).toEqual([]);
    expect(handle.findFiles('', { limit: 2 })).toHaveLength(2);
    expect(handle.findFiles('', { limit: Number.NaN })).toHaveLength(3);

    // Destructured methods work without `this` binding, and paths normalize consistently.
    const { readFile, readText } = handle;
    expect(await readFile(1, 'Models\\Weapon\\Sword.ecm')).toEqual(data);
    expect(getFile).toHaveBeenCalledWith(1, 'models/weapon/sword.ecm');
    expect(await readText(1, '/models/weapon/sword.ecm')).toBe('[Header]\nversion=1');
    await expect(readFile(1, 'models/missing.ecm')).rejects.toThrow(/File not found/);
    await expect(readFile(99, 'missing')).rejects.toThrow(/Unknown package slot/);
  });

  it('downloads only the exact subarray slice via downloadBlob even when destructured', async () => {
    const spy = vi.spyOn(downloadMod, 'downloadBlob').mockImplementation(() => {});
    const backing = new Uint8Array([9, 1, 2, 3, 9]);
    const slice = backing.subarray(1, 4);
    const { downloadFile } = createPckDebugHandle(
      'local',
      () => [makeSlot(1, 'models', ['models/a.bin'])],
      async () => slice,
    );

    await downloadFile(1, 'Models\\A.bin');
    expect(spy).toHaveBeenCalledTimes(1);
    const [blob, filename] = spy.mock.calls[0];
    expect(filename).toBe('a.bin');
    expect(blob.size).toBe(3);
    spy.mockRestore();
  });
});
