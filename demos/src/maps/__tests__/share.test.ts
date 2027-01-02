import { afterEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_PACKAGE_VIEW, type PackageView } from '@shared/package';
import type { ClientFiles } from '../client-files';
import type { LoadPreview } from '../previews';
import {
  createMapsRelayHandler, createRemotePackage, fetchAddableFiles, isValidManifest, packFiles, receiveFiles, remotePreviews,
} from '../share';

const room = { relayUrl: 'https://relay.test', roomCode: 'ABCDEFGHJ', guestId: 'guest' };
const bytes = (text: string) => new TextEncoder().encode(text);
const pkg: PackageView = {
  ...EMPTY_PACKAGE_VIEW,
  read: async (path) => (path.startsWith('missing') ? null : bytes(path)),
  list: (prefix) => ['models/马.ecm', 'models/马.ski', 'litmodels/a1/gate.bmd'].filter((path) => path.startsWith(prefix)),
};

function host(loadPreview: LoadPreview = vi.fn()) {
  const files = ['trn2', 'ecwld', 'ecbsd'].map((ext) => new File([bytes('terrain')], `a1.${ext}`, { lastModified: 1 }));
  const client = { maps: new Map([['a1', new Map(files.map((file) => [file.name, file]))]]), packages: [] };
  const handler = createMapsRelayHandler(
    () => ({ client: client as unknown as ClientFiles, archives: { ready: true, error: null } }), pkg, loadPreview,
  );
  return (op: string, query: Record<string, string>) => handler(op, query, new AbortController().signal);
}

describe('archives of a host', () => {
  it('takes every path for an existing one', () => {
    const remote = createRemotePackage(room);
    expect(remote.resolve('Gfx\\Fire.gfx')).toBe('gfx/fire.gfx');
    expect(remote.resolveEngine('Town\\Fire.dds', ['gfx/textures/'])).toBe('gfx/textures/town/fire.dds');
  });
});

describe('packed files', () => {
  const files = [null, bytes('one'), null, new Uint8Array(0), bytes('four'), null];

  it('survive the way cut into any parts', async () => {
    const body = packFiles(files);
    for (const size of [1, 5, 24, 1000]) {
      const received: Array<Uint8Array | null> = [];
      const stream = new ReadableStream({
        start(controller) {
          for (let i = 0; i < body.length; i += size) controller.enqueue(body.slice(i, i + size));
          controller.close();
        },
      });
      await receiveFiles(new Response(stream), files.length, (i, file) => { received[i] = file; });
      expect(received).toEqual(files);
    }
  });

  it('are given as they arrive, also when the rest is lost', async () => {
    const body = packFiles([bytes('one'), bytes('two')]);
    let controller!: ReadableStreamDefaultController;
    const response = new Response(new ReadableStream({ start(c) { controller = c; } }));
    const remote = createRemotePackage(room, async () => response);
    const [one, two] = [remote.read('one'), remote.read('two')];
    controller.enqueue(body.slice(0, -1));
    expect(await one).toEqual(bytes('one'));
    controller.close();
    await expect(two).rejects.toThrow(/incomplete/);
  });
});

describe('maps host', () => {
  it('lists maps and gives only their files', async () => {
    const handle = host();
    const list = await handle('maps', {});
    const manifest = JSON.parse((list as { body: string }).body);
    expect(isValidManifest(manifest)).toBe(true);
    expect(manifest.maps).toEqual({ a1: ['a1.trn2', 'a1.ecwld', 'a1.ecbsd'] });
    expect(manifest.editIds).toEqual({ a1: 'a1.ecwld|7|1\na1.ecbsd|7|1' });
    // Hosts with an older page have no IDs.
    expect(isValidManifest({ ...manifest, editIds: undefined })).toBe(true);
    expect(await handle('map-file', { map: 'a1', name: 'a1.trn2' })).toMatchObject({ body: bytes('terrain') });
    expect(await handle('map-file', { map: 'a1', name: 'secret' })).toMatchObject({ status: 404 });
  });
});

describe('fetchAddableFiles', () => {
  afterEach(() => vi.unstubAllGlobals());
  const get = (reply: unknown) => {
    vi.stubGlobal('fetch', async () => reply);
    return fetchAddableFiles(room, new AbortController().signal);
  };

  it('gets models and buildings of the host', async () => {
    const reply = await host()('addable-files', {}) as { body: Uint8Array<ArrayBuffer> };
    expect(await get(new Response(reply.body)))
      .toEqual({ models: ['models/马.ecm'], buildings: ['litmodels/a1/gate.bmd'] });
  });

  it('rejects anything else', async () => {
    const wrong = new Blob(['{"models":[1]}']).stream().pipeThrough(new CompressionStream('gzip'));
    await expect(get(new Response(wrong))).rejects.toThrow('wrong list');
  });
});

describe('remotePreviews', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('gets the picture that the host drew, once per theme, and asks again after a failure', async () => {
    const drawn = vi.fn<LoadPreview>(async (_map, theme) => ({
      width: 4000, length: 2000,
      picture: { convertToBlob: async () => new Blob([theme]) } as unknown as OffscreenCanvas,
    }));
    const handle = host(drawn);
    let online = false;
    const fetchImpl = vi.fn(async (url: string) => {
      const { pathname, searchParams } = new URL(url);
      const reply = await handle(pathname.split('/').pop()!, Object.fromEntries(searchParams)) as {
        status?: number; body?: Uint8Array<ArrayBuffer>;
      };
      return new Response(reply.body, { status: online ? reply.status ?? 200 : 504 });
    });
    vi.stubGlobal('fetch', fetchImpl);
    vi.stubGlobal('createImageBitmap', (blob: Blob) => blob.text());

    const { load } = remotePreviews(room);
    await expect(load('a1', 'dark')).rejects.toThrow('504');
    online = true;
    const [dark, again] = await Promise.all([load('a1', 'dark'), load('a1', 'dark')]);
    expect(dark).toEqual({ width: 4000, length: 2000, picture: 'dark' });
    expect(again).toBe(dark);
    expect((await load('a1', 'light')).picture).toBe('light');
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    await expect(load('secret', 'light')).rejects.toThrow('404');
    expect(drawn.mock.calls.every(([map]) => map === 'a1')).toBe(true);

    // Other guests get the same pictures.
    await remotePreviews(room).load('a1', 'dark');
    expect(drawn).toHaveBeenCalledTimes(2);
  });

  it('asks for a few pictures at a time, the latest first', async () => {
    const replies: Array<() => void> = [];
    const asked: string[] = [];
    const body = packFiles([bytes('{"width":1,"length":1}'), bytes('x')]) as Uint8Array<ArrayBuffer>;
    vi.stubGlobal('fetch', vi.fn((url: string) => new Promise((resolve) => {
      asked.push(new URL(url).searchParams.get('map')!);
      replies.push(() => resolve(new Response(body)));
    })));
    vi.stubGlobal('createImageBitmap', (blob: Blob) => blob.text());
    const { load } = remotePreviews(room);
    const all = Promise.all(Array.from({ length: 6 }, (_, i) => load(`a${i}`, 'light')));
    expect(replies).toHaveLength(4);
    replies[0]();
    await vi.waitFor(() => expect(replies).toHaveLength(5));
    replies[1]();
    await vi.waitFor(() => expect(replies).toHaveLength(6));
    replies.forEach((reply) => reply());
    expect(await all).toHaveLength(6);
    expect(asked).toEqual(['a0', 'a1', 'a2', 'a3', 'a5', 'a4']);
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
