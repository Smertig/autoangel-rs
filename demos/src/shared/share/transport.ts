/** Provider-agnostic peer-to-peer transport contracts for demo sharing. */

export interface PeerConnection {
  readonly peerId: string;
  /** Send a JSON control string or a binary chunk frame. */
  send(data: string | Uint8Array): void;
  /** Optional backpressure hook invoked between binary chunks on large transfers. */
  waitForDrain?(): Promise<void>;
  onMessage(handler: (data: string | ArrayBuffer) => void): () => void;
  onClose(handler: () => void): () => void;
  close(): void;
}

export interface HostTransport {
  readonly roomCode: string;
  onPeer(handler: (conn: PeerConnection) => void): () => void;
  onError(handler: (err: Error) => void): () => void;
  close(): void;
}

export interface TransportOptions {
  /** Optional custom STUN/TURN servers passed straight to WebRTC. */
  iceServers?: RTCIceServer[];
  signal?: AbortSignal;
}

export interface ShareTransportFactory {
  createHost(opts?: TransportOptions): Promise<HostTransport>;
  connectClient(roomCode: string, opts?: TransportOptions): Promise<PeerConnection>;
}
