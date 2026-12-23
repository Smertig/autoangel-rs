import { describe, expect, it, vi } from 'vitest';
import {
  RelayError,
  RelayOfflineError,
  cleanGuestName,
  fetchRelay,
  generateRoomCode,
  normalizeRelayUrl,
  startRelayHost,
  subscribeRelayEvents,
  type ShareActivityEntry,
} from '../relay';

class FakeWebSocket extends EventTarget {
  static readonly OPEN = 1;
  readyState = FakeWebSocket.OPEN;
  sent: string[] = [];

  constructor(public readonly url: string) {
    super();
  }

  send(data: string) {
    this.sent.push(data);
  }

  close() {
    this.readyState = 3;
    this.dispatchEvent(new CloseEvent('close', { code: 1000 }));
  }

  emitMessage(data: string) {
    this.dispatchEvent(new MessageEvent('message', { data }));
  }

  emitClose(code = 1006, reason = '') {
    this.readyState = 3;
    this.dispatchEvent(new CloseEvent('close', { code, reason }));
  }
}

describe('normalizeRelayUrl', () => {
  it('accepts http(s) and ws(s) origins and rejects path prefixes or bad schemes', () => {
    expect(normalizeRelayUrl('https://relay.example.com/')).toEqual({
      httpBase: 'https://relay.example.com',
      wsBase: 'wss://relay.example.com',
    });
    expect(normalizeRelayUrl('ws://localhost:8787')).toEqual({
      httpBase: 'http://localhost:8787',
      wsBase: 'ws://localhost:8787',
    });
    expect(() => normalizeRelayUrl('https://relay.example.com/prefix')).toThrow(/path prefix/);
    expect(() => normalizeRelayUrl('ftp://relay.example.com')).toThrow(/scheme/);
    expect(() => normalizeRelayUrl('not-a-url')).toThrow(/Invalid relay URL/);
  });
});

describe('generateRoomCode', () => {
  it('returns 16-char alphanumeric codes', () => {
    const code = generateRoomCode();
    expect(code).toMatch(/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{16}$/);
  });
});

describe('fetchRelay', () => {
  it('returns OK response and maps 410 to RelayOfflineError', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(new Uint8Array([1, 2, 3]), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(null, { status: 410, headers: { 'X-Share-Error': 'Host is offline' } }),
      )
      .mockResolvedValueOnce(
        new Response(null, { status: 404, headers: { 'X-Share-Error': 'Missing' } }),
      );

    const ok = await fetchRelay('https://relay.example.com', 'ROOM123456789012', 'file', { pkgId: '1', path: 'a' }, { fetchImpl: fetchMock });
    expect(Array.from(new Uint8Array(await ok.arrayBuffer()))).toEqual([1, 2, 3]);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://relay.example.com/room/ROOM123456789012/r/file?pkgId=1&path=a',
    );

    await expect(
      fetchRelay('https://relay.example.com', 'ROOM123456789012', 'manifest', undefined, { fetchImpl: fetchMock }),
    ).rejects.toBeInstanceOf(RelayOfflineError);

    await expect(
      fetchRelay('https://relay.example.com', 'ROOM123456789012', 'file', undefined, { fetchImpl: fetchMock }),
    ).rejects.toMatchObject({ name: 'RelayError', status: 404, message: 'Missing' } satisfies Partial<RelayError>);
  });
});

describe('startRelayHost', () => {
  it('waits for ready, posts replies with X-Host-Token, cancels inflight requests, and reports unexpected close', async () => {
    let socket: FakeWebSocket | null = null;
    const WsImpl = class extends FakeWebSocket {
      constructor(url: string) {
        super(url);
        socket = this;
        queueMicrotask(() => this.emitMessage(JSON.stringify({ t: 'ready', hostToken: 'tok-123' })));
      }
    } as unknown as typeof WebSocket;

    const posted: Array<{ url: string; init?: RequestInit }> = [];
    const fetchMock = vi.fn<typeof fetch>(async (url, init) => {
      posted.push({ url: String(url), init });
      return new Response('ok', { status: 200 });
    });

    const activity: ShareActivityEntry[] = [];
    const errors: string[] = [];
    let aborted = false;

    const host = await startRelayHost({
      relayUrl: 'https://relay.example.com',
      roomCode: 'ABCDEFGHJKLMNPQR',
      WebSocketImpl: WsImpl,
      fetchImpl: fetchMock,
      onActivity: (e) => activity.push(e),
      onError: (e) => errors.push(e.message),
      handler: async (op, query, signal) => {
        if (op === 'slow') {
          return new Promise((resolve) => {
            signal.addEventListener('abort', () => {
              aborted = true;
              resolve({ status: 499, body: null });
            });
          });
        }
        if (op === 'unicode_err') {
          return { status: 404, error: 'Missing: 武器/меч.ecm', body: null, target: 'pck:武器/меч.ecm' };
        }
        if (op === 'rejected') {
          return { status: 200, body: new Uint8Array([1]), target: 'pck:expired' };
        }
        return {
          status: 200,
          contentType: 'application/octet-stream',
          body: new Uint8Array([9, 8, 7]),
          target: `pck:${query.path}`,
        };
      },
    });

    expect(host.roomCode).toBe('ABCDEFGHJKLMNPQR');
    socket!.emitMessage(JSON.stringify({ t: 'req', id: 'r1', op: 'file', query: { path: 'a.txt' } }));
    await vi.waitFor(() => expect(posted).toHaveLength(1));

    const headers = posted[0].init?.headers as Record<string, string>;
    expect(posted[0].url).toBe('https://relay.example.com/room/ABCDEFGHJKLMNPQR/reply/r1');
    expect(headers['X-Host-Token']).toBe('tok-123');
    expect(headers['X-Share-Status']).toBe('200');
    expect(activity.some((e) => e.action === 'request' && e.target === 'pck:a.txt' && e.bytes === 3)).toBe(true);

    // Non-ASCII filenames must be percent-encoded in HTTP headers (ByteString safe).
    socket!.emitMessage(JSON.stringify({ t: 'req', id: 'r_uni', op: 'unicode_err', query: {} }));
    await vi.waitFor(() => expect(posted).toHaveLength(2));
    const uniHeaders = posted[1].init?.headers as Record<string, string>;
    expect(uniHeaders['X-Share-Error']).toBe(encodeURIComponent('Missing: 武器/меч.ecm'));

    // Rejected reply upload must log as request_error, not success.
    fetchMock.mockResolvedValueOnce(new Response('expired', { status: 404 }));
    socket!.emitMessage(JSON.stringify({ t: 'req', id: 'r_rej', op: 'rejected', query: {} }));
    await vi.waitFor(() =>
      expect(
        activity.some((e) => e.action === 'request_error' && e.target === 'pck:expired'),
      ).toBe(true),
    );

    socket!.emitMessage(JSON.stringify({ t: 'req', id: 'r2', op: 'slow', query: {} }));
    socket!.emitMessage(JSON.stringify({ t: 'cancel', id: 'r2' }));
    await vi.waitFor(() => expect(aborted).toBe(true));

    host.notifyManifestChanged();
    expect(socket!.sent).toContain(JSON.stringify({ t: 'manifest_changed' }));

    socket!.emitClose(1006);
    expect(errors).toEqual(['Relay connection closed unexpectedly']);
  });

  it('encodes errors safely across surrogate-pair boundaries and decodes percent-encoded UTF-8 X-Share-Error', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(null, {
        status: 404,
        headers: { 'X-Share-Error': encodeURIComponent('Missing: 武器/меч.ecm') },
      }),
    );
    await expect(
      fetchRelay('https://relay.example.com', 'ROOM123456789012', 'file', undefined, {
        fetchImpl: fetchMock,
      }),
    ).rejects.toMatchObject({ status: 404, message: 'Missing: 武器/меч.ecm' });

    // Trigger host error containing a non-BMP emoji straddling UTF-16 index 200.
    let socket: FakeWebSocket | null = null;
    const WsImpl = class extends FakeWebSocket {
      constructor(url: string) {
        super(url);
        socket = this;
        queueMicrotask(() => this.emitMessage(JSON.stringify({ t: 'ready', hostToken: 'tok-s' })));
      }
    } as unknown as typeof WebSocket;
    const posted: Array<Record<string, string>> = [];
    const postMock = vi.fn<typeof fetch>(async (_url, init) => {
      posted.push(init?.headers as Record<string, string>);
      return new Response('ok', { status: 200 });
    });
    const host = await startRelayHost({
      relayUrl: 'https://relay.example.com',
      roomCode: 'ABCDEFGHJKLMNPQR',
      WebSocketImpl: WsImpl,
      fetchImpl: postMock,
      handler: async () => ({ status: 404, error: `${'a'.repeat(199)}😀tail`, body: null }),
    });
    socket!.emitMessage(JSON.stringify({ t: 'req', id: 'r_sur', op: 'file', query: {} }));
    await vi.waitFor(() => expect(posted).toHaveLength(1));
    expect(decodeURIComponent(posted[0]['X-Share-Error'])).toBe(`${'a'.repeat(199)}😀`);
    host.stop();
  });
});

describe('guest identification', () => {
  it('guests send their tab id; the host strips it from the query and reports presence', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response('ok'));
    await fetchRelay('https://relay.example.com', 'ROOM123456789012', 'file', { path: 'a' }, {
      fetchImpl: fetchMock,
      guestId: 'GUEST234',
    });
    await fetchRelay('https://relay.example.com', 'ROOM123456789012', 'manifest', undefined, {
      fetchImpl: fetchMock,
      guestId: 'GUEST234',
    });
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
      'https://relay.example.com/room/ROOM123456789012/r/file?path=a&_g=GUEST234',
      'https://relay.example.com/room/ROOM123456789012/r/manifest?_g=GUEST234',
    ]);

    let socket: FakeWebSocket | null = null;
    const WsImpl = class extends FakeWebSocket {
      constructor(url: string) {
        super(url);
        socket = this;
        queueMicrotask(() => this.emitMessage(JSON.stringify({ t: 'ready', hostToken: 't' })));
      }
    } as unknown as typeof WebSocket;
    const queries: Record<string, string>[] = [];
    const activity: ShareActivityEntry[] = [];
    const guests: string[][] = [];
    const names: unknown[] = [];
    await startRelayHost({
      relayUrl: 'https://relay.example.com',
      WebSocketImpl: WsImpl,
      fetchImpl: vi.fn<typeof fetch>(async () => new Response('ok')),
      onActivity: (e) => activity.push(e),
      onGuests: (ids, n) => {
        guests.push(ids);
        names.push(Object.fromEntries(n ?? []));
      },
      handler: async (_op, query) => {
        queries.push(query);
        return { status: 200, body: new Uint8Array([1]) };
      },
    });

    socket!.emitMessage(JSON.stringify({ t: 'guests', ids: ['GUEST234', 7] }));
    socket!.emitMessage(
      JSON.stringify({
        t: 'guests',
        ids: ['GUEST234'],
        names: { GUEST234: ' Агент:\n GFX ', BAD1: 7, BAD2: '\u202e' },
      }),
    );
    socket!.emitMessage(
      JSON.stringify({ t: 'req', id: 'r1', op: 'file', query: { path: 'a', _g: 'GUEST234' } }),
    );
    socket!.emitMessage(JSON.stringify({ t: 'req', id: 'r2', op: 'file', query: { path: 'b' } }));
    await vi.waitFor(() => expect(activity).toHaveLength(2));

    expect(guests).toEqual([['GUEST234'], ['GUEST234']]);
    expect(names).toEqual([{}, { GUEST234: 'Агент: GFX' }]);
    expect(queries).toEqual([{ path: 'a' }, { path: 'b' }]);
    expect(activity.map((e) => e.guest)).toEqual(['GUEST234', undefined]);
  });
});

describe('guest names', () => {
  it('are sent with the event stream only when given', () => {
    const urls: string[] = [];
    const EventSourceImpl = class {
      constructor(url: string) {
        urls.push(url);
      }
      addEventListener() {}
      close() {}
    } as unknown as typeof EventSource;
    const subscribe = (guestName: string | null) =>
      subscribeRelayEvents('https://r.example.com', 'ROOM', {}, {
        guestId: 'GUEST234',
        guestName,
        EventSourceImpl,
      });
    subscribe(null);
    subscribe('Агент & Co');
    expect(urls[0]).toBe('https://r.example.com/room/ROOM/events?g=GUEST234');
    expect(new URL(urls[1]).searchParams.get('n')).toBe('Агент & Co');
  });

  it('are reduced to one short visible line', () => {
    expect(cleanGuestName('a\r\n\tb\u0000c  d')).toBe('a b c d');
    expect(cleanGuestName('\u202eevil\u200b\u2066 \ud800x')).toBe('evil x');
    expect(cleanGuestName('\u3164\u200d \n')).toBe('');
    expect(cleanGuestName('😀'.repeat(70))).toBe('😀'.repeat(40));
  });
});
