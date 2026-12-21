/**
 * PeerJS implementation of `ShareTransportFactory`.
 * This is the only module in the repo that imports `peerjs` (lazily on use).
 */

import type { DataConnection, Peer } from 'peerjs';
import type {
  HostTransport,
  PeerConnection,
  ShareTransportFactory,
  TransportOptions,
} from '../transport';

const PEER_ID_PREFIX = 'autoangel-share-';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 16;

const HIGH_WATER_MARK = 256 * 1024;
const LOW_WATER_MARK = 64 * 1024;
const CONNECT_TIMEOUT_MS = 20_000;

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new Error('Connection cancelled');
}

function generateRoomCode(): string {
  const bytes = new Uint8Array(CODE_LENGTH);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

function toPeerId(roomCode: string): string {
  return `${PEER_ID_PREFIX}${roomCode.trim().toLowerCase()}`;
}

function wrapDataConnection(conn: DataConnection): PeerConnection {
  const msgHandlers = new Set<(data: string | ArrayBuffer) => void>();
  const closeHandlers = new Set<() => void>();
  let closed = false;

  const dc = conn.dataChannel as RTCDataChannel | undefined;
  if (dc) {
    dc.binaryType = 'arraybuffer';
    try {
      dc.bufferedAmountLowThreshold = LOW_WATER_MARK;
    } catch {
      // Some browsers restrict setting threshold before open.
    }
  }

  const handleData = (raw: unknown) => {
    if (closed) return;
    if (typeof raw === 'string') {
      for (const h of msgHandlers) h(raw);
      return;
    }
    if (raw instanceof ArrayBuffer) {
      for (const h of msgHandlers) h(raw);
      return;
    }
    if (ArrayBuffer.isView(raw)) {
      const buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer;
      for (const h of msgHandlers) h(buf);
    }
  };

  const handleClose = () => {
    if (closed) return;
    closed = true;
    for (const h of closeHandlers) h();
  };

  conn.on('data', handleData);
  conn.on('close', handleClose);
  conn.on('error', handleClose);

  const waitForDrain = async (): Promise<void> => {
    const channel = conn.dataChannel as RTCDataChannel | undefined;
    if (!channel || closed || channel.readyState !== 'open') return;
    if (channel.bufferedAmount <= HIGH_WATER_MARK) return;

    await new Promise<void>((resolve) => {
      const done = () => {
        channel.removeEventListener('bufferedamountlow', done);
        channel.removeEventListener('close', done);
        resolve();
      };
      channel.addEventListener('bufferedamountlow', done, { once: true });
      channel.addEventListener('close', done, { once: true });
      // Fallback check in case the event fired before attaching.
      if (closed || channel.readyState !== 'open' || channel.bufferedAmount <= LOW_WATER_MARK) {
        done();
      }
    });
  };

  return {
    peerId: conn.peer,
    send(data: string | Uint8Array): void {
      if (closed) return;
      const channel = conn.dataChannel as RTCDataChannel | undefined;
      if (channel && channel.readyState === 'open') {
        // Send directly on the RTCDataChannel when open so `serialization: 'raw'`
        // stays zero-overhead for both strings and binary slices.
        if (typeof data === 'string') {
          channel.send(data);
        } else {
          channel.send(data as Uint8Array<ArrayBuffer>);
        }
      } else {
        conn.send(data);
      }
    },
    waitForDrain,
    onMessage(handler) {
      msgHandlers.add(handler);
      return () => msgHandlers.delete(handler);
    },
    onClose(handler) {
      closeHandlers.add(handler);
      return () => closeHandlers.delete(handler);
    },
    close(): void {
      if (closed) return;
      closed = true;
      conn.close();
      for (const h of closeHandlers) h();
    },
  };
}

function peerOptions(opts?: TransportOptions) {
  return opts?.iceServers ? { config: { iceServers: opts.iceServers } } : undefined;
}

export function createPeerJsTransport(): ShareTransportFactory {
  async function loadPeerCtor() {
    const mod = await import('peerjs');
    return mod.Peer;
  }

  return {
    async createHost(opts?: TransportOptions): Promise<HostTransport> {
      throwIfAborted(opts?.signal);
      const PeerCtor = await loadPeerCtor();
      throwIfAborted(opts?.signal);
      const roomCode = generateRoomCode();
      const peer: Peer = new PeerCtor(toPeerId(roomCode), peerOptions(opts));

      await new Promise<void>((resolve, reject) => {
        const cleanup = () => {
          clearTimeout(timer);
          opts?.signal?.removeEventListener('abort', onAbort);
        };
        const onAbort = () => {
          cleanup();
          peer.destroy();
          reject(new Error('Share start cancelled'));
        };
        const timer = setTimeout(() => {
          cleanup();
          peer.destroy();
          reject(new Error('Timed out connecting to PeerJS signaling server'));
        }, CONNECT_TIMEOUT_MS);
        opts?.signal?.addEventListener('abort', onAbort, { once: true });

        peer.once('open', () => {
          cleanup();
          resolve();
        });
        peer.once('error', (err) => {
          cleanup();
          peer.destroy();
          reject(new Error(`PeerJS host error: ${err.message}`));
        });
        if (opts?.signal?.aborted) onAbort();
      });

      const peerHandlers = new Set<(conn: PeerConnection) => void>();
      const errHandlers = new Set<(err: Error) => void>();
      const childPeers = new Set<PeerConnection>();

      peer.on('connection', (conn) => {
        const deliverOpen = () => {
          const wrapped = wrapDataConnection(conn);
          childPeers.add(wrapped);
          wrapped.onClose(() => childPeers.delete(wrapped));
          for (const h of peerHandlers) h(wrapped);
        };
        if (conn.open) {
          deliverOpen();
        } else {
          conn.once('open', deliverOpen);
        }
      });
      peer.on('error', (err) => {
        const wrapped = err instanceof Error ? err : new Error(String(err));
        for (const h of errHandlers) h(wrapped);
      });

      return {
        roomCode,
        onPeer(handler) {
          peerHandlers.add(handler);
          return () => peerHandlers.delete(handler);
        },
        onError(handler) {
          errHandlers.add(handler);
          return () => errHandlers.delete(handler);
        },
        close(): void {
          for (const c of childPeers) c.close();
          childPeers.clear();
          peer.destroy();
        },
      };
    },

    async connectClient(roomCode: string, opts?: TransportOptions): Promise<PeerConnection> {
      throwIfAborted(opts?.signal);
      const PeerCtor = await loadPeerCtor();
      throwIfAborted(opts?.signal);
      const peerOpts = peerOptions(opts);
      const peer: Peer = peerOpts ? new PeerCtor(peerOpts) : new PeerCtor();

      try {
        await new Promise<void>((resolve, reject) => {
          const cleanup = () => {
            clearTimeout(timer);
            opts?.signal?.removeEventListener('abort', onAbort);
          };
          const onAbort = () => {
            cleanup();
            reject(new Error('Connection cancelled'));
          };
          const timer = setTimeout(() => {
            cleanup();
            reject(new Error('Timed out connecting to PeerJS signaling server'));
          }, CONNECT_TIMEOUT_MS);
          opts?.signal?.addEventListener('abort', onAbort, { once: true });

          peer.once('open', () => {
            cleanup();
            resolve();
          });
          peer.once('error', (err) => {
            cleanup();
            reject(new Error(`PeerJS signaling error: ${err.message}`));
          });
          if (opts?.signal?.aborted) onAbort();
        });

        throwIfAborted(opts?.signal);

        const conn = peer.connect(toPeerId(roomCode), {
          reliable: true,
          serialization: 'raw',
        });

        await new Promise<void>((resolve, reject) => {
          const cleanup = () => {
            clearTimeout(timer);
            opts?.signal?.removeEventListener('abort', onAbort);
            peer.off('error', onPeerError);
            conn.off('error', onConnError);
            conn.off('close', onCloseBeforeOpen);
          };
          const onAbort = () => {
            cleanup();
            reject(new Error('Connection cancelled'));
          };
          const timer = setTimeout(() => {
            cleanup();
            reject(new Error('Timed out connecting to host'));
          }, CONNECT_TIMEOUT_MS);
          opts?.signal?.addEventListener('abort', onAbort, { once: true });

          const onPeerError = (err: unknown) => {
            cleanup();
            const msg = err instanceof Error ? err.message : String(err);
            reject(new Error(msg.includes('Could not connect') ? 'Host not found or offline' : msg));
          };
          const onConnError = (err: unknown) => {
            cleanup();
            reject(err instanceof Error ? err : new Error(String(err)));
          };
          const onCloseBeforeOpen = () => {
            cleanup();
            reject(new Error('Connection closed before opening'));
          };

          const onOpen = () => {
            cleanup();
            resolve();
          };
          conn.once('open', onOpen);
          peer.once('error', onPeerError);
          conn.once('error', onConnError);
          conn.once('close', onCloseBeforeOpen);
          if (opts?.signal?.aborted) onAbort();
          else if (conn.open) onOpen();
        });

        const wrapped = wrapDataConnection(conn);
        // Tear down the client's PeerJS signaling handle when the DataChannel closes.
        wrapped.onClose(() => peer.destroy());
        return wrapped;
      } catch (err) {
        peer.destroy();
        throw err;
      }
    },
  };
}
