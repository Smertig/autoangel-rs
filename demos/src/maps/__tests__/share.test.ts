import { describe, expect, it, vi } from 'vitest';
import { EMPTY_PACKAGE_VIEW, type PackageView } from '@shared/package';
import type { ClientFiles } from '../client-files';
import { createMapsRelayHandler, createRemotePackage, isValidManifest, packFiles, unpackFiles } from '../share';

const room = { relayUrl: 'https://relay.test', roomCode: 'ABCDEFGHJ', guestId: 'guest' };
const bytes = (text: string) => new TextEncoder().encode(text);
const pkg: PackageView = {
  ...EMPTY_PACKAGE_VIEW,
  read: async (path) => (path.startsWith('missing') ? null : bytes(path)),
};

function host() {
  const file = new File([bytes('terrain')], 'a1.trn2');
  const client = { maps: new Map([['a1', new Map([['a1.trn2', file]])]]), packages: [] };
  const handler = createMapsRelayHandler(
    () => ({ client: client as unknown as ClientFiles, archives: { ready: true, error: null } }), pkg,
  );
  return (op: string, query: Record<string, string>) => handler(op, query, new AbortController().signal);
}

describe('packed files', () => {
  it('survive the way, with missing and empty ones', () => {
    const files = [bytes('one'), null, new Uint8Array(0), bytes('four')];
    const body = packFiles(files).buffer as ArrayBuffer;
    expect(unpackFiles(body, 4)).toEqual(files);
    expect(() => unpackFiles(body.slice(0, -1), 4)).toThrow(/incomplete/);
  });
});

describe('maps host', () => {
  it('lists maps and gives only their files', async () => {
    const handle = host();
    const list = await handle('maps', {});
    const manifest = JSON.parse((list as { body: string }).body);
    expect(isValidManifest(manifest)).toBe(true);
    expect(manifest.maps).toEqual({ a1: ['a1.trn2'] });
    expect(await handle('map-file', { map: 'a1', name: 'a1.trn2' })).toMatchObject({ body: bytes('terrain') });
    expect(await handle('map-file', { map: 'a1', name: 'secret' })).toMatchObject({ status: 404 });
  });
});

describe('createRemotePackage', () => {
  it('joins reads that wait together and answers each with its own file', async () => {
    const handle = host();
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      const query = Object.fromEntries(new URL(String(url)).searchParams);
      const reply = await handle('archive-files', query);
      return new Response((reply as { body: Uint8Array<ArrayBuffer> }).body);
    });
    const remote = createRemotePackage(room, fetchImpl as typeof fetch);
    const paths = ['litmodels\\дом.bmd', 'missing', 'b'];
    const files = await Promise.all(paths.map((path) => remote.read(path)));
    expect(files).toEqual([bytes(paths[0]), null, bytes('b')]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    fetchImpl.mockClear();
    const many = Array.from({ length: 400 }, (_, i) => `buildings\\some\\folder\\texture${i}.dds`);
    expect(await Promise.all(many.map((path) => remote.read(path)))).toEqual(many.map(bytes));
    expect(fetchImpl.mock.calls.length).toBeGreaterThan(1);
    expect(fetchImpl.mock.calls.every(([url]) => String(url).length < 8000)).toBe(true);
  });
});
