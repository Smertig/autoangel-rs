import type { HostTransport, PeerConnection, ShareTransportFactory } from '../transport';

/** Minimal in-memory loopback transport for deterministic unit tests. */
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
          : (data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer);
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
