import { describe, expect, it } from 'vitest';
import {
  ShareClientSession,
  ShareDisconnectedError,
  ShareHostSession,
  ShareRpcError,
  type ShareActivityEntry,
} from '../session';
import { parseShareCodeFromHash, buildShareUrl } from '../hash';
import type { HostTransport, PeerConnection, ShareTransportFactory } from '../transport';

/** Minimal in-memory loopback transport for deterministic session tests. */
export function createLoopbackTransport(): ShareTransportFactory {
  const hosts = new Map<string, { onPeer: (conn: PeerConnection) => void; closed: boolean }>();
  let seq = 0;

  function makePair(clientId: string, hostId: string): [PeerConnection, PeerConnection] {
    let closed = false;
    const msgA = new Set<(d: string | ArrayBuffer) => void>();
    const msgB = new Set<(d: string | ArrayBuffer) => void>();
    const closeA = new Set<() => void>();
    const closeB = new Set<() => void>();

    const deliver = (target: Set<(d: string | ArrayBuffer) => void>, data: string | Uint8Array) => {
      if (closed) return;
      const copy: string | ArrayBuffer =
        typeof data === 'string'
          ? data
          : data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
      queueMicrotask(() => {
        if (closed) return;
        for (const h of target) h(copy);
      });
    };

    const doClose = () => {
      if (closed) return;
      closed = true;
      queueMicrotask(() => {
        for (const h of closeA) h();
        for (const h of closeB) h();
      });
    };

    const a: PeerConnection = {
      peerId: clientId,
      send: (d) => deliver(msgB, d),
      onMessage: (h) => { msgA.add(h); return () => msgA.delete(h); },
      onClose: (h) => { closeA.add(h); return () => closeA.delete(h); },
      close: doClose,
    };
    const b: PeerConnection = {
      peerId: hostId,
      send: (d) => deliver(msgA, d),
      onMessage: (h) => { msgB.add(h); return () => msgB.delete(h); },
      onClose: (h) => { closeB.add(h); return () => closeB.delete(h); },
      close: doClose,
    };
    return [a, b];
  }

  return {
    async createHost(): Promise<HostTransport> {
      const code = `room-${++seq}`;
      const peerHandlers = new Set<(c: PeerConnection) => void>();
      const errHandlers = new Set<(e: Error) => void>();
      const entry = {
        closed: false,
        onPeer: (conn: PeerConnection) => {
          for (const h of peerHandlers) h(conn);
        },
      };
      hosts.set(code, entry);
      return {
        roomCode: code,
        onPeer: (h) => { peerHandlers.add(h); return () => peerHandlers.delete(h); },
        onError: (h) => { errHandlers.add(h); return () => errHandlers.delete(h); },
        close: () => {
          entry.closed = true;
          hosts.delete(code);
        },
      };
    },
    async connectClient(roomCode: string): Promise<PeerConnection> {
      const host = hosts.get(roomCode);
      if (!host || host.closed) throw new Error(`Room not found: ${roomCode}`);
      const [clientEnd, hostEnd] = makePair(`guest-${++seq}`, `host-${seq}`);
      queueMicrotask(() => host.onPeer(hostEnd));
      return clientEnd;
    },
  };
}

describe('ShareHostSession / ShareClientSession', () => {
  it('completes handshake, delivers initial & broadcast events, and logs activity', async () => {
    const transport = createLoopbackTransport();
    const activities: ShareActivityEntry[] = [];
    const host = new ShareHostSession({
      app: 'pck',
      transport,
      getInitialEvents: () => [{ name: 'manifest', payload: { seq: 1, items: ['a.dds'] } }],
      onActivity: (e) => activities.push(e),
    });
    const code = await host.start();

    const received: unknown[] = [];
    const client = new ShareClientSession({ app: 'pck', roomCode: code, transport });
    client.onEvent('manifest', (p) => received.push(p));
    await client.connect();

    await new Promise((r) => setTimeout(r, 20));
    expect(received).toEqual([{ seq: 1, items: ['a.dds'] }]);

    host.broadcastEvent('manifest', { seq: 2, items: ['a.dds', 'b.smd'] });
    await new Promise((r) => setTimeout(r, 20));
    expect(received).toEqual([
      { seq: 1, items: ['a.dds'] },
      { seq: 2, items: ['a.dds', 'b.smd'] },
    ]);

    expect(activities.some((a) => a.action === 'connected' && a.guestLabel === 'Guest #1')).toBe(true);
    client.disconnect();
    host.stop();
  });

  it('rejects a client connecting with the wrong app id', async () => {
    const transport = createLoopbackTransport();
    const host = new ShareHostSession({ app: 'pck', transport });
    const code = await host.start();

    const client = new ShareClientSession({ app: 'elements', roomCode: code, transport });
    await expect(client.connect()).rejects.toMatchObject({ code: 'WRONG_APP' });
    host.stop();
  });

  it('streams multi-chunk binary files and logs bytes and target', async () => {
    const transport = createLoopbackTransport();
    const activities: ShareActivityEntry[] = [];
    const big = new Uint8Array(70_000);
    for (let i = 0; i < big.length; i++) big[i] = i % 251;

    const host = new ShareHostSession({
      app: 'pck',
      transport,
      chunkSize: 16_384,
      onActivity: (e) => activities.push(e),
    });
    host.registerMethod('get_file', async (params) => {
      const { path } = params as { path: string };
      if (path === 'missing') throw new ShareRpcError('NOT_FOUND', 'No such file');
      if (path === 'empty') return { kind: 'bytes', data: new Uint8Array(0), target: 'p:empty' };
      return { kind: 'bytes', data: big, target: `p:${path}` };
    });

    const code = await host.start();
    const client = new ShareClientSession({ app: 'pck', roomCode: code, transport });
    await client.connect();

    const got = await client.requestBytes('get_file', { path: 'tex/a.dds' });
    expect(got.byteLength).toBe(big.byteLength);
    expect(got[0]).toBe(big[0]);
    expect(got[big.length - 1]).toBe(big[big.length - 1]);

    const empty = await client.requestBytes('get_file', { path: 'empty' });
    expect(empty.byteLength).toBe(0);

    await expect(client.requestBytes('get_file', { path: 'missing' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });

    const readLog = activities.find((a) => a.action === 'request' && a.target === 'p:tex/a.dds');
    expect(readLog?.bytes).toBe(70_000);
    expect(activities.some((a) => a.action === 'request_error')).toBe(true);
    expect(host.getGuests()[0].bytesSent).toBe(70_000);

    client.disconnect();
    host.stop();
  });

  it('rejects in-flight requests with ShareDisconnectedError when host stops', async () => {
    const transport = createLoopbackTransport();
    const host = new ShareHostSession({ app: 'pck', transport });
    host.registerMethod(
      'slow',
      () => new Promise(() => { /* never resolves */ }),
    );
    const code = await host.start();
    const client = new ShareClientSession({ app: 'pck', roomCode: code, transport });
    await client.connect();

    const p = client.requestBytes('slow');
    await new Promise((r) => setTimeout(r, 10));
    host.stop();

    await expect(p).rejects.toBeInstanceOf(ShareDisconnectedError);
  });

  it('supports large chunked JSON responses (e.g. big manifests)', async () => {
    const transport = createLoopbackTransport();
    const bigList = Array.from({ length: 1200 }, (_, i) => `models/npc/creature_${i}.smd`);
    const host = new ShareHostSession({
      app: 'pck',
      transport,
      chunkSize: 4096,
      getInitialEvents: () => [{ name: 'manifest', payload: { files: bigList } }],
    });
    const code = await host.start();
    const client = new ShareClientSession({ app: 'pck', roomCode: code, transport });
    const manifestPromise = new Promise<{ files: string[] }>((resolve) => {
      client.onEvent('manifest', (p) => resolve(p as { files: string[] }));
    });
    await client.connect();
    const manifest = await manifestPromise;
    expect(manifest.files).toEqual(bigList);
    client.disconnect();
    host.stop();
  });

  it('parses and builds #share hash URLs', () => {
    const url = buildShareUrl('abc-123', 'https://example.github.io/demos/pck/');
    expect(url).toBe('https://example.github.io/demos/pck/#share=abc-123');
    expect(parseShareCodeFromHash('#share=abc-123')).toBe('abc-123');
    expect(parseShareCodeFromHash('#other=1&share=xyz')).toBe('xyz');
    expect(parseShareCodeFromHash('')).toBeNull();
  });

  it('rejects oversized or pre-handshake json_start and malformed JSON', async () => {
    const transport = createLoopbackTransport();
    const host = new ShareHostSession({ app: 'pck', transport });
    const code = await host.start();

    const raw1 = await transport.connectClient(code);
    let closed1 = false;
    raw1.onClose(() => { closed1 = true; });
    raw1.send(JSON.stringify({ t: 'json_start', msgId: 1, byteLength: 999_999_999 }));
    await new Promise((r) => setTimeout(r, 300));
    expect(closed1).toBe(true);

    const raw2 = await transport.connectClient(code);
    let closed2 = false;
    raw2.onClose(() => { closed2 = true; });
    raw2.send('null');
    await new Promise((r) => setTimeout(r, 300));
    expect(closed2).toBe(true);

    host.stop();
  });

  it('times out unanswered requests and keeps duplicate peer connections isolated', async () => {
    const transport = createLoopbackTransport();
    const host = new ShareHostSession({ app: 'pck', transport });
    host.registerMethod('hang', () => new Promise(() => {}));
    const code = await host.start();

    const c1 = new ShareClientSession({
      app: 'pck',
      roomCode: code,
      transport,
      requestTimeoutMs: 40,
    });
    const c2 = new ShareClientSession({ app: 'pck', roomCode: code, transport });
    await c1.connect();
    await c2.connect();
    expect(host.getGuests()).toHaveLength(2);

    await expect(c1.requestBytes('hang')).rejects.toMatchObject({ code: 'TIMEOUT' });
    c1.disconnect();
    await new Promise((r) => setTimeout(r, 20));
    expect(host.getGuests()).toHaveLength(1);

    c2.disconnect();
    host.stop();
  });
});
