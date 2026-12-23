// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { RelayEventHandlers } from '@shared/share/relay';

const fetchRelay = vi.fn();
const subscriptions: RelayEventHandlers[] = [];
const guestNames: unknown[] = [];

vi.mock('@shared/share/relay', async (importActual) => {
  const actual = await importActual<typeof import('@shared/share/relay')>();
  return {
    ...actual,
    fetchRelay: (...args: unknown[]) => fetchRelay(...args),
    subscribeRelayEvents: (
      _url: string,
      _room: string,
      handlers: RelayEventHandlers,
      opts: { guestName?: string | null },
    ) => {
      subscriptions.push(handlers);
      guestNames.push(opts.guestName);
      return () => {};
    },
  };
});

const { RelayOfflineError } = await import('@shared/share/relay');
const { useRemotePackageSlots } = await import('../useRemotePackageSlots');

/** From a host that predates separate file lists, so the lists come inside. */
const MANIFEST = {
  slots: [
    {
      pkgId: 1,
      stem: 'models',
      colorIndex: 0,
      color: '#f00',
      version: 1,
      fileCount: 1,
      pckName: 'models.pck',
      pckSize: 10,
      fileId: 'fp',
      fileList: ['a.ecm'],
    },
  ],
};

const manifestOk = () => fetchRelay.mockResolvedValueOnce(new Response(JSON.stringify(MANIFEST)));
const offline = () => fetchRelay.mockRejectedValueOnce(new RelayOfflineError());

beforeEach(() => {
  vi.useFakeTimers();
  fetchRelay.mockReset();
  subscriptions.length = 0;
  guestNames.length = 0;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const render = () => renderHook(() => useRemotePackageSlots('ROOM', 'https://relay.example.com'));

it('joins under the given name and joins again when it changes', () => {
  const { rerender } = renderHook(
    ({ name }: { name: string | null }) =>
      useRemotePackageSlots('ROOM', 'https://relay.example.com', name),
    { initialProps: { name: null as string | null } },
  );
  rerender({ name: 'Agent' });
  rerender({ name: 'Agent' });
  expect(guestNames).toEqual([null, 'Agent']);
});

/** Open the latest event stream, which makes the hook fetch the manifest. */
const openStream = () =>
  act(async () => {
    subscriptions.at(-1)!.onOpen?.();
    await vi.advanceTimersByTimeAsync(0);
  });

/** Fail the latest event stream, which makes the hook probe the manifest for the reason. */
const failStream = () =>
  act(async () => {
    subscriptions.at(-1)!.onError?.();
    await vi.advanceTimersByTimeAsync(0);
  });

const settle = () => act(() => vi.advanceTimersByTimeAsync(0));

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** A host serving file lists separately; each list waits until the test settles it. */
function fakeHost(pkgIds: number[]) {
  const host = {
    pkgIds,
    lists: new Map<number, ReturnType<typeof deferred<Response>>>(),
    manifest: () =>
      new Response(
        JSON.stringify({
          slots: host.pkgIds.map((pkgId) => ({
            ...MANIFEST.slots[0],
            fileList: undefined,
            pkgId,
            stem: `p${pkgId}`,
            fileId: `fp${pkgId}`,
          })),
        }),
      ),
    sendList: async (pkgId: number) => {
      host.lists.get(pkgId)!.resolve(new Response(JSON.stringify([`p${pkgId}.txt`])));
      await settle();
    },
  };
  fetchRelay.mockImplementation(
    (_url: string, _room: string, op: string, query: Record<string, string>) => {
      if (op === 'manifest') return Promise.resolve(host.manifest());
      const list = deferred<Response>();
      host.lists.set(Number(query.pkgId), list);
      return list.promise;
    },
  );
  return host;
}

describe('useRemotePackageSlots file lists', () => {
  const ids = (items: Array<{ pkgId: number }>) => items.map((i) => i.pkgId);

  it('shows every package at once and opens each as its list arrives', async () => {
    const host = fakeHost([1, 2]);
    const { result } = render();
    await openStream();
    expect(result.current.connectionState).toBe('connected');
    expect(ids(result.current.packages)).toEqual([1, 2]);
    expect(ids(result.current.loadingEntries)).toEqual([1, 2]);

    await host.sendList(2);
    expect(ids(result.current.slots)).toEqual([2]);
    expect(ids(result.current.loadingEntries)).toEqual([1]);
    await host.sendList(1);
    expect(ids(result.current.slots)).toEqual([1, 2]);
  });

  it('connects to a host with no packages and picks up the first one opened', async () => {
    const host = fakeHost([]);
    const { result } = render();
    await openStream();
    expect(result.current.connectionState).toBe('connected');
    expect(result.current.loadingEntries).toEqual([]);

    host.pkgIds = [1];
    act(() => subscriptions[0].onManifestChanged?.());
    await settle();
    await host.sendList(1);
    expect(ids(result.current.slots)).toEqual([1]);
  });

  it('downloads a limited number of lists at once', async () => {
    const host = fakeHost([1, 2, 3, 4, 5, 6]);
    render();
    await openStream();
    expect([...host.lists.keys()]).toEqual([1, 2, 3, 4]);
    await host.sendList(3);
    expect([...host.lists.keys()]).toEqual([1, 2, 3, 4, 5]);
  });

  it('fetches only new lists when the manifest changes', async () => {
    const host = fakeHost([1, 2]);
    const { result } = render();
    await openStream();
    await host.sendList(1);
    const running = host.lists.get(2)!;
    host.lists.clear();

    host.pkgIds = [1, 2, 3];
    act(() => subscriptions[0].onManifestChanged?.());
    await settle();
    expect([...host.lists.keys()]).toEqual([3]);
    host.lists.set(2, running);
    await host.sendList(2);
    expect(ids(result.current.slots)).toEqual([1, 2]);
  });

  it('stays connected when the host closes a package whose list is loading', async () => {
    const host = fakeHost([1, 2]);
    const { result } = render();
    await openStream();
    host.pkgIds = [1];
    host.lists.get(2)!.reject(new RelayOfflineError());
    await settle();
    expect(result.current.connectionState).toBe('connected');
    expect(ids(result.current.packages)).toEqual([1]);
  });

  it('retries a failing list with growing delays, keeping the loaded ones', async () => {
    const host = fakeHost([1, 2]);
    const { result } = render();
    await openStream();
    await host.sendList(1);
    host.lists.get(2)!.reject(new Error('HTTP 502'));
    await settle();
    expect(result.current.retry).toMatchObject({ attempt: 1 });
    expect(ids(result.current.slots)).toEqual([1]);

    host.lists.clear();
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    await openStream();
    expect([...host.lists.keys()]).toEqual([2]);
    host.lists.get(2)!.reject(new Error('HTTP 502'));
    await settle();
    expect(result.current.retry).toMatchObject({ attempt: 2 });
  });

  it('does not retry an invalid list', async () => {
    const host = fakeHost([1]);
    const { result } = render();
    await openStream();
    host.lists.get(1)!.resolve(new Response('{"nope": 1}'));
    await settle();
    expect(result.current.connectionState).toBe('error');
    expect(result.current.retry).toBeNull();
  });
});

describe('useRemotePackageSlots reconnect', () => {
  it('requests the manifest once, after the event stream opens', async () => {
    manifestOk();
    const { result } = render();
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(fetchRelay).not.toHaveBeenCalled();
    await openStream();
    expect(fetchRelay).toHaveBeenCalledTimes(1);
    expect(result.current.connectionState).toBe('connected');
  });

  it('keeps slots and retries with backoff after the host goes offline', async () => {
    manifestOk();
    const { result } = render();
    await openStream();
    expect(result.current.connectionState).toBe('connected');

    offline();
    manifestOk();
    act(() => subscriptions[0].onHostOffline?.());
    expect(result.current.connectionState).toBe('reconnecting');
    expect(result.current.retry).toMatchObject({ attempt: 1 });
    expect(result.current.slots).toHaveLength(1);

    await act(() => vi.advanceTimersByTimeAsync(999));
    expect(fetchRelay).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(subscriptions).toHaveLength(2);
    await failStream();
    expect(fetchRelay).toHaveBeenCalledTimes(2);
    expect(result.current.retry).toMatchObject({ attempt: 2 });
    expect(result.current.slots).toHaveLength(1);

    await act(() => vi.advanceTimersByTimeAsync(2_000));
    await openStream();
    expect(fetchRelay).toHaveBeenCalledTimes(3);
    expect(result.current.connectionState).toBe('connected');
    expect(result.current.retry).toBeNull();
    expect(result.current.error).toBeNull();
  });

  it('retries transient failures of the first connection', async () => {
    fetchRelay.mockRejectedValueOnce(new Error('HTTP 502'));
    manifestOk();
    const { result } = render();
    await openStream();
    expect(result.current.connectionState).toBe('reconnecting');
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    await openStream();
    expect(result.current.connectionState).toBe('connected');
  });

  it('reconnect() skips the pending delay', async () => {
    manifestOk();
    const { result } = render();
    await openStream();
    offline();
    act(() => subscriptions[0].onHostOffline?.());
    manifestOk();
    // Fail a few times so the next delay is long.
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    await failStream();
    expect(result.current.retry?.nextAt).not.toBeNull();
    act(() => result.current.reconnect());
    await openStream();
    expect(result.current.connectionState).toBe('connected');
  });

  it('does not retry an invalid manifest', async () => {
    fetchRelay.mockResolvedValueOnce(new Response(JSON.stringify({ slots: 'nope' })));
    const { result } = render();
    await openStream();
    expect(result.current.connectionState).toBe('error');
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(fetchRelay).toHaveBeenCalledTimes(1);
    expect(result.current.retry).toBeNull();
  });

  it('does not retry malformed manifest JSON', async () => {
    fetchRelay.mockResolvedValueOnce(new Response('{"slots": ['));
    const { result } = render();
    await openStream();
    expect(result.current.connectionState).toBe('error');
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(fetchRelay).toHaveBeenCalledTimes(1);
  });

  it('disconnect() cancels a pending retry', async () => {
    manifestOk();
    const { result } = render();
    await openStream();
    act(() => subscriptions[0].onHostOffline?.());
    act(() => result.current.disconnect());
    expect(result.current.connectionState).toBe('disconnected');
    expect(result.current.retry).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(fetchRelay).toHaveBeenCalledTimes(1);
    expect(result.current.connectionState).toBe('disconnected');
  });
});

describe('useRemotePackageSlots join', () => {
  it('goes from the relay to the host to the file list download', async () => {
    const host = fakeHost([1]);
    const { result } = render();
    expect(result.current.join).toEqual({ stage: 'relay' });
    const manifest = deferred<Response>();
    fetchRelay.mockReturnValueOnce(manifest.promise);
    await openStream();
    expect(result.current.join).toEqual({ stage: 'host' });

    manifest.resolve(host.manifest());
    await settle();
    expect(result.current.join).toEqual({ stage: 'lists', received: 0, size: null });

    const bytes = new TextEncoder().encode(JSON.stringify(['a.ecm', 'b.ecm']));
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({ start: (c) => void (controller = c) });
    host.lists.get(1)!.resolve(
      new Response(body, { headers: { 'X-Share-Size': String(bytes.length) } }),
    );
    controller.enqueue(bytes.slice(0, bytes.length / 2));
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(result.current.join).toEqual({
      stage: 'lists',
      received: Math.floor(bytes.length / 2),
      size: bytes.length,
    });
    expect(result.current.loadingEntries[0].progress).toBe(47);
    expect(result.current.transfers.active).toEqual([]);

    controller.enqueue(bytes.slice(bytes.length / 2));
    controller.close();
    await settle();
    expect(result.current.slots.map((p) => p.fileList)).toEqual([['a.ecm', 'b.ecm']]);
    expect(result.current.loadingEntries).toEqual([]);
  });

  it('stays on the relay step while probing a stream that failed to open', async () => {
    fetchRelay.mockReturnValueOnce(new Promise(() => {}));
    const { result } = render();
    await failStream();
    expect(fetchRelay).toHaveBeenCalledTimes(1);
    expect(result.current.join).toEqual({ stage: 'relay' });
  });
});

describe('useRemotePackageSlots index', () => {
  it('follows the host indexing flag, treating its absence as off', async () => {
    manifestOk();
    const { result } = render();
    await openStream();
    expect(result.current.indexingEnabled).toBe(false);

    fetchRelay.mockResolvedValueOnce(
      new Response(JSON.stringify({ ...MANIFEST, indexingEnabled: true })),
    );
    act(() => subscriptions[0].onManifestChanged?.());
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(result.current.indexingEnabled).toBe(true);
  });

  it('getRefs() asks the host for one path and rejects malformed replies', async () => {
    manifestOk();
    const { result } = render();
    await openStream();

    const refs = { outgoing: [], incoming: [] };
    fetchRelay.mockResolvedValueOnce(new Response(JSON.stringify(refs)));
    await expect(result.current.getRefs('a.ecm')).resolves.toEqual(refs);
    expect(fetchRelay).toHaveBeenLastCalledWith(
      'https://relay.example.com',
      'ROOM',
      'refs',
      { path: 'a.ecm' },
      expect.anything(),
    );

    fetchRelay.mockResolvedValueOnce(new Response(JSON.stringify({ outgoing: [] })));
    await expect(result.current.getRefs('a.ecm')).rejects.toThrow(/invalid references/);
  });
});
