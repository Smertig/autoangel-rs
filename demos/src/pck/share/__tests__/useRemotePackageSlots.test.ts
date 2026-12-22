// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { RelayEventHandlers } from '@shared/share/relay';

const fetchRelay = vi.fn();
const subscriptions: RelayEventHandlers[] = [];

vi.mock('@shared/share/relay', async (importActual) => {
  const actual = await importActual<typeof import('@shared/share/relay')>();
  return {
    ...actual,
    fetchRelay: (...args: unknown[]) => fetchRelay(...args),
    subscribeRelayEvents: (_url: string, _room: string, handlers: RelayEventHandlers) => {
      subscriptions.push(handlers);
      return () => {};
    },
  };
});

const { RelayOfflineError } = await import('@shared/share/relay');
const { useRemotePackageSlots } = await import('../useRemotePackageSlots');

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
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const render = () => renderHook(() => useRemotePackageSlots('ROOM', 'https://relay.example.com'));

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
  it('goes from the relay to the host to the package list download', async () => {
    let respond!: (res: Response) => void;
    fetchRelay.mockReturnValueOnce(new Promise<Response>((r) => (respond = r)));
    const { result } = render();
    expect(result.current.join).toEqual({ stage: 'relay' });
    await openStream();
    expect(result.current.join).toEqual({ stage: 'host' });

    const bytes = new TextEncoder().encode(JSON.stringify(MANIFEST));
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({ start: (c) => void (controller = c) });
    respond(new Response(body, { headers: { 'X-Share-Size': String(bytes.length) } }));
    controller.enqueue(bytes.slice(0, 40));
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(result.current.join).toEqual({ stage: 'download', received: 40, size: bytes.length });
    expect(result.current.transfers.active).toEqual([]);

    controller.enqueue(bytes.slice(40));
    controller.close();
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(result.current.connectionState).toBe('connected');
    expect(result.current.slots).toHaveLength(1);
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
