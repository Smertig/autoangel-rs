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

  it('logs guests joining and leaving, but not the presence snapshot after a reconnect', async () => {
    succeed();
    const { result } = render();
    await act(() => result.current.start());
    expect(result.current.guests).toBeNull();

    act(() => hosts[0].opts.onGuests?.(['g1']));
    act(() => hosts[0].opts.onGuests?.(['g1', 'g2']));
    act(() => hosts[0].opts.onGuests?.(['g2']));
    expect(result.current.guests).toEqual(['g2']);
    expect(result.current.guestLabels).toEqual({ g1: 'Guest A', g2: 'Guest B' });
    const log = () => result.current.activity.map((e) => `${e.action}:${e.guest}`).reverse();
    expect(log()).toEqual(['guest_joined:g1', 'guest_joined:g2', 'guest_left:g1']);

    succeed();
    act(() => dropConnection(hosts[0]));
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    // Guest streams were closed during the outage: the relay reports nobody, then they rejoin.
    act(() => hosts[1].opts.onGuests?.([]));
    act(() => hosts[1].opts.onGuests?.(['g2']));
    expect(log()).toEqual([
      'guest_joined:g1',
      'guest_joined:g2',
      'guest_left:g1',
      'guest_joined:g2',
    ]);
    expect(result.current.guestLabels.g2).toBe('Guest B');
  });

  it('counts requests and bytes for the whole session', async () => {
    succeed();
    const { result } = render();
    await act(() => result.current.start());
    expect(result.current.stats?.lastRequestAt).toBeNull();
    const at = Date.now();
    act(() => {
      hosts[0].opts.onActivity?.({ id: 1, at, action: 'request', bytes: 100, guest: 'g9' });
      hosts[0].opts.onActivity?.({ id: 2, at: at + 1, action: 'request_error', error: 'x' });
      hosts[0].opts.onActivity?.({ id: 3, at: at + 2, action: 'manifest_changed' });
    });
    act(() => result.current.clearActivity());
    expect(result.current.stats).toMatchObject({
      requests: 2,
      bytesSent: 100,
      lastRequestAt: at + 1,
      byGuest: new Map([['g9', { requests: 1, bytesSent: 100 }]]),
    });
    expect(result.current.guestLabels).toEqual({ g9: 'Guest A' });

    act(() => result.current.stop());
    expect(result.current.stats).toBeNull();
  });

  it('keeps names of guests that left and follows a renamed guest', async () => {
    succeed();
    const { result } = render();
    await act(() => result.current.start());
    act(() => hosts[0].opts.onGuests?.(['g1', 'g2'], new Map([['g1', 'Old'], ['g2', 'Other']])));
    act(() => hosts[0].opts.onGuests?.(['g1'], new Map([['g1', 'New']])));
    expect(result.current.guestNames).toEqual(new Map([['g1', 'New'], ['g2', 'Other']]));
    act(() => hosts[0].opts.onGuests?.(['g1'], new Map()));
    expect(result.current.guestNames).toEqual(new Map([['g2', 'Other']]));
    expect(result.current.guestLabels).toEqual({ g1: 'Guest A', g2: 'Guest B' });
  });

  it('keeps guest labels across sessions so earlier log rows stay labelled', async () => {
    succeed();
    const { result } = render();
    await act(() => result.current.start());
    act(() => hosts[0].opts.onGuests?.(['g1', 'g2']));
    act(() => result.current.stop());

    succeed();
    await act(() => result.current.start());
    act(() => hosts[1].opts.onGuests?.(['g3', 'g2']));
    expect(result.current.guestLabels).toEqual({ g1: 'Guest A', g2: 'Guest B', g3: 'Guest C' });
    expect(result.current.activity.every((e) => !e.guest || result.current.guestLabels[e.guest])).toBe(
      true,
    );
  });
});

describe('guestLabel', () => {
  it('continues past Z with two letters', async () => {
    const { guestLabel } = await import('../useShareHost');
    expect([0, 25, 26, 27, 701, 702].map(guestLabel)).toEqual([
      'Guest A',
      'Guest Z',
      'Guest AA',
      'Guest AB',
      'Guest ZZ',
      'Guest AAA',
    ]);
  });
});
