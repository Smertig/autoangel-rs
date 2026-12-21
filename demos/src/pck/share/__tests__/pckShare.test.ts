import { describe, expect, it } from 'vitest';
import { buildTree } from '@shared/components/FileTree';
import { ShareClientSession, ShareHostSession } from '@shared/share/session';
import { createLoopbackTransport } from '@shared/share/__tests__/loopback';
import type { PackageSlot } from '../../usePackageSlots';
import { configurePckShareHost } from '../host';
import {
  PCK_EVENT_MANIFEST,
  PCK_METHOD_GET_FILE,
  PCK_SHARE_APP,
  buildPckManifest,
  type PckManifest,
} from '../protocol';
import { isValidPckManifest } from '../useRemotePackageSlots';

function makeSlot(pkgId: number, stem: string, files: string[]): PackageSlot {
  return {
    pkgId,
    stem,
    colorIndex: 0,
    color: '#4dabf7',
    fileList: files,
    tree: buildTree(files),
    version: 0x20003,
    fileCount: files.length,
    pckName: `${stem}.pck`,
    pckSize: 1024,
    fileId: `${stem}.pck|1024|0`,
  };
}

describe('pck share host protocol', () => {
  it('serves files present in open slots and blocks paths outside fileList', async () => {
    const transport = createLoopbackTransport();
    const files = new Map<string, Uint8Array>([
      ['1:models/hero.smd', new Uint8Array([1, 2, 3, 4])],
      ['1:secret/not_listed.bin', new Uint8Array([9, 9])],
    ]);
    let slots: PackageSlot[] = [makeSlot(1, 'models', ['models/hero.smd'])];

    const host = new ShareHostSession({
      app: PCK_SHARE_APP,
      transport,
      getInitialEvents: () => [{ name: PCK_EVENT_MANIFEST, payload: buildPckManifest(1, slots) }],
    });
    configurePckShareHost(
      host,
      () => slots,
      async (pkgId, path) => {
        const data = files.get(`${pkgId}:${path}`);
        if (!data) throw new Error('missing');
        return data;
      },
    );

    const code = await host.start();
    const client = new ShareClientSession({ app: PCK_SHARE_APP, roomCode: code, transport });
    const manifestPromise = new Promise<PckManifest>((resolve) => {
      client.onEvent(PCK_EVENT_MANIFEST, (p) => resolve(p as PckManifest));
    });
    await client.connect();

    const manifest = await manifestPromise;
    expect(manifest.slots[0].pckName).toBe('models.pck');

    const bytes = await client.requestBytes(PCK_METHOD_GET_FILE, {
      pkgId: 1,
      path: 'models/hero.smd',
    });
    expect(Array.from(bytes)).toEqual([1, 2, 3, 4]);

    await expect(
      client.requestBytes(PCK_METHOD_GET_FILE, { pkgId: 1, path: 'secret/not_listed.bin' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });

    // Closing the slot on host rejects subsequent reads with REMOVED.
    slots = [];
    await expect(
      client.requestBytes(PCK_METHOD_GET_FILE, { pkgId: 1, path: 'models/hero.smd' }),
    ).rejects.toMatchObject({ code: 'REMOVED' });

    client.disconnect();
    host.stop();
  });

  it('rejects malformed manifests before building trees', () => {
    expect(isValidPckManifest(null)).toBe(false);
    expect(isValidPckManifest({ seq: '1', slots: [] })).toBe(false);
    expect(isValidPckManifest({ seq: 1, slots: [{ pkgId: 1, fileList: [123] }] })).toBe(false);
    expect(isValidPckManifest(buildPckManifest(1, [makeSlot(1, 'models', ['a.smd'])]))).toBe(true);
  });
});
