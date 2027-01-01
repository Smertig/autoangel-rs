import { describe, expect, it, vi } from 'vitest';
import { buildTree } from '@shared/components/FileTree';
import { PackageRemovedError, type PackageSlot } from '../../usePackageSlots';
import { createPckRelayHandler } from '../host';
import type { Edge } from '../../index/types';
import { MANIFEST_WITHOUT_LISTS, isValidPckManifest, isValidPckRefs } from '../protocol';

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
    const handler = createPckRelayHandler(() => slots, getFile, () => null, () => 0);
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

describe('createPckRelayHandler file lists', () => {
  const signal = new AbortController().signal;
  const handler = createPckRelayHandler(() => [makeSlot()], async () => new Uint8Array(), () => null, () => 0);

  it('leaves lists out of the manifest only for guests that ask for them separately', async () => {
    const slotsFor = async (query: Record<string, string>) => {
      const parsed: unknown = JSON.parse(String((await handler('manifest', query, signal)).body));
      if (!isValidPckManifest(parsed)) throw new Error('invalid manifest');
      return parsed.slots;
    };
    expect((await slotsFor({}))[0].fileList).toEqual(makeSlot().fileList);
    const [slim] = await slotsFor(MANIFEST_WITHOUT_LISTS);
    expect(slim).not.toHaveProperty('fileList');
    expect(slim).toMatchObject({ pckName: 'models.pck', fileCount: 2 });
  });

  it('serves the list of one open package', async () => {
    const res = await handler('file-list', { pkgId: '1' }, signal);
    expect(res.status).toBe(200);
    expect(JSON.parse(String(res.body))).toEqual(makeSlot().fileList);
    expect((await handler('file-list', {}, signal)).status).toBe(400);
    expect((await handler('file-list', { pkgId: '2' }, signal)).status).toBe(410);
  });
});

function makeEdge(fromPath: string, resolved: string | null): Edge {
  return {
    fromPkgId: 1,
    fromPath,
    fromName: 'ecm',
    kind: 'skin-model',
    raw: resolved ?? 'missing.ski',
    candidates: [resolved ?? 'missing.ski'],
    resolved,
  };
}

describe('createPckRelayHandler refs', () => {
  const signal = new AbortController().signal;
  const getFile = async () => new Uint8Array();
  const edge = makeEdge('models/sword.ecm', 'models/sword.ski');
  const index = {
    getOutgoing: vi.fn((key: string) => (key === 'models/sword.ecm' ? [edge] : [])),
    getIncoming: vi.fn((key: string) => (key === 'models/sword.ski' ? [edge] : [])),
  };

  async function manifestIndexing(handler: ReturnType<typeof createPckRelayHandler>) {
    const res = await handler('manifest', {}, signal);
    return (JSON.parse(String(res.body)) as { indexingEnabled: boolean }).indexingEnabled;
  }

  it('answers with the index edges of the canonical path while indexing is on', async () => {
    const handler = createPckRelayHandler(() => [makeSlot()], getFile, () => index, () => 0);
    expect(await manifestIndexing(handler)).toBe(true);

    const res = await handler('refs', { path: 'Models\\Sword.ecm' }, signal);
    expect(res.status).toBe(200);
    const refs = JSON.parse(String(res.body)) as unknown;
    expect(isValidPckRefs(refs)).toBe(true);
    expect(refs).toEqual({ outgoing: [edge], incoming: [] });
    expect(index.getOutgoing).toHaveBeenCalledWith('models/sword.ecm');

    expect((await handler('refs', {}, signal)).status).toBe(400);
  });

  it('refuses refs and reports indexing off in the manifest while indexing is off', async () => {
    const handler = createPckRelayHandler(() => [makeSlot()], getFile, () => null, () => 0);
    expect(await manifestIndexing(handler)).toBe(false);
    expect((await handler('refs', { path: 'models\\sword.ecm' }, signal)).status).toBe(404);
  });
});

describe('isValidPckRefs', () => {
  it('rejects replies with malformed edges', () => {
    const edge = makeEdge('a.ecm', null);
    expect(isValidPckRefs({ outgoing: [edge], incoming: [] })).toBe(true);
    expect(isValidPckRefs({ outgoing: [edge] })).toBe(false);
    expect(isValidPckRefs({ outgoing: [{ ...edge, resolved: 1 }], incoming: [] })).toBe(false);
    expect(isValidPckRefs({ outgoing: [], incoming: [{ ...edge, candidates: [1] }] })).toBe(false);
  });
});
