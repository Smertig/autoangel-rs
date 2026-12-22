// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { StartRelayHostOptions } from '../relay';

const startRelayHost = vi.fn();
vi.mock('../relay', () => ({ startRelayHost: (o: StartRelayHostOptions) => startRelayHost(o) }));

const { useShareHost } = await import('../useShareHost');

interface FakeHost {
  roomCode: string;
  opts: StartRelayHostOptions;
  stop: ReturnType<typeof vi.fn>;
  notifyManifestChanged: ReturnType<typeof vi.fn>;
}

const hosts: FakeHost[] = [];

function succeed() {
  startRelayHost.mockImplementationOnce(async (opts: StartRelayHostOptions) => {
    const host: FakeHost = {
      roomCode: opts.roomCode ?? 'NEWROOM000000000',
      opts,
      stop: vi.fn(),
      notifyManifestChanged: vi.fn(),
    };
    hosts.push(host);
    return host;
  });
}

function fail(message = 'Room code already in use') {
  startRelayHost.mockImplementationOnce(async () => {
    throw new Error(message);
  });
}

function dropConnection(host: FakeHost) {
  host.opts.onError?.(new Error('Relay connection closed unexpectedly'));
  host.opts.onClose?.();
}

const flush = () => act(async () => {});

beforeEach(() => {
  vi.useFakeTimers();
  startRelayHost.mockReset();
  hosts.length = 0;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function render() {
  return renderHook(() =>
    useShareHost({ relayUrl: 'https://relay.example.com', handler: async () => ({}) }),
  );
}

describe('useShareHost reconnect', () => {
  it('reconnects to the same room with backoff after the relay drops', async () => {
    succeed();
    const { result } = render();
    await act(() => result.current.start());
    expect(result.current.status).toBe('active');
    const url = result.current.shareUrl;

    fail();
    fail();
    succeed();
    act(() => dropConnection(hosts[0]));
    expect(result.current.status).toBe('reconnecting');
    expect(result.current.shareUrl).toBe(url);
    expect(result.current.reconnect).toMatchObject({ attempt: 1 });

    await act(() => vi.advanceTimersByTimeAsync(999));
    expect(startRelayHost).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(startRelayHost).toHaveBeenCalledTimes(2);
    expect(result.current.reconnect).toMatchObject({ attempt: 2 });

    await act(() => vi.advanceTimersByTimeAsync(2_000));
    expect(startRelayHost).toHaveBeenCalledTimes(3);
    expect(result.current.reconnect).toMatchObject({ attempt: 3 });

    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(startRelayHost).toHaveBeenCalledTimes(4);
    expect(startRelayHost.mock.calls.slice(1).map(([o]) => o.roomCode)).toEqual([
      'NEWROOM000000000',
      'NEWROOM000000000',
      'NEWROOM000000000',
    ]);
    expect(result.current.status).toBe('active');
    expect(result.current.reconnect).toBeNull();
    expect(result.current.error).toBeNull();
    expect(result.current.shareUrl).toBe(url);

    // Backoff restarts from the first delay after a successful reconnect.
    succeed();
    act(() => dropConnection(hosts[1]));
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(startRelayHost).toHaveBeenCalledTimes(5);
    expect(result.current.status).toBe('active');
  });

  it('stop cancels a pending reconnect', async () => {
    succeed();
    const { result } = render();
    await act(() => result.current.start());
    act(() => dropConnection(hosts[0]));
    act(() => result.current.stop());
    expect(result.current.status).toBe('idle');
    expect(result.current.shareUrl).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(startRelayHost).toHaveBeenCalledTimes(1);
  });

  it('stop during a running reconnect attempt discards its result', async () => {
    succeed();
    const { result } = render();
    await act(() => result.current.start());

    let resolveAttempt!: (h: FakeHost) => void;
    startRelayHost.mockImplementationOnce(
      (opts: StartRelayHostOptions) =>
        new Promise<FakeHost>((r) => {
          resolveAttempt = (h) => r({ ...h, opts });
        }),
    );
    act(() => dropConnection(hosts[0]));
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(result.current.reconnect).toEqual({ attempt: 1, nextAt: null });

    act(() => result.current.stop());
    const late: FakeHost = {
      roomCode: 'NEWROOM000000000',
      opts: {} as StartRelayHostOptions,
      stop: vi.fn(),
      notifyManifestChanged: vi.fn(),
    };
    resolveAttempt(late);
    await flush();
    expect(late.stop).toHaveBeenCalled();
    expect(result.current.status).toBe('idle');
  });

  it('does not retry a failed initial start', async () => {
    fail('Failed to connect to relay server');
    const { result } = render();
    await act(() => result.current.start());
    expect(result.current.status).toBe('error');
    expect(result.current.error).toBe('Failed to connect to relay server');
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(startRelayHost).toHaveBeenCalledTimes(1);
  });

  it('keeps activity ids unique across reconnects', async () => {
    succeed();
    const { result } = render();
    await act(() => result.current.start());
    const entry = { id: 1, at: 0, action: 'request' as const, target: 'a' };
    act(() => hosts[0].opts.onActivity?.(entry));

    succeed();
    act(() => dropConnection(hosts[0]));
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    act(() => hosts[1].opts.onActivity?.({ ...entry, target: 'b' }));

    const ids = result.current.activity.map((e) => e.id);
    expect(new Set(ids).size).toBe(2);
  });
});
