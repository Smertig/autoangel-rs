/**
 * Generic RPC + push-event session layer over `ShareTransportFactory`.
 * Shared by all demos (pck, elements, pck-diff) via `app` handshake tag.
 */

import {
  FRAME_KIND_BINARY,
  FRAME_KIND_JSON,
  MAX_BINARY_STREAM_BYTES,
  MAX_JSON_STREAM_BYTES,
  StreamAssembler,
  decodeFrame,
  decodeJsonPayload,
  sendChunked,
  sendJsonMessage,
  type JsonEncoding,
} from './framing';
import type { HostTransport, PeerConnection, ShareTransportFactory, TransportOptions } from './transport';

export const PROTOCOL_VERSION = 2;

const MAX_CONCURRENT_JSON_STREAMS = 4;
const MAX_AGGREGATE_JSON_BYTES = 32 * 1024 * 1024;
const MAX_CONCURRENT_REQUESTS = 16;
const MAX_AGGREGATE_BINARY_BYTES = 256 * 1024 * 1024;
const DEFAULT_HANDSHAKE_TIMEOUT_MS = 15_000;
const DEFAULT_REQUEST_TIMEOUT_MS = 30_000;

export type ShareAppId = 'pck' | 'elements' | 'pck-diff';

export type ShareErrorCode =
  | 'BAD_PROTOCOL'
  | 'WRONG_APP'
  | 'NOT_FOUND'
  | 'REMOVED'
  | 'FAILED'
  | 'CANCELLED'
  | 'TIMEOUT'
  | 'BUSY';

export class ShareRpcError extends Error {
  constructor(
    public readonly code: ShareErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ShareRpcError';
  }
}

export class ShareDisconnectedError extends ShareRpcError {
  constructor(message = 'Connection closed') {
    super('REMOVED', message);
    this.name = 'ShareDisconnectedError';
  }
}

export type ShareActivityAction =
  | 'connected'
  | 'disconnected'
  | 'event_sent'
  | 'request'
  | 'request_error'
  | 'cancelled';

export interface ShareActivityEntry {
  id: number;
  at: number;
  guestId: string;
  guestLabel: string;
  action: ShareActivityAction;
  name?: string;
  target?: string;
  bytes?: number;
  durationMs?: number;
  error?: string;
}

export interface ShareGuestInfo {
  id: string;
  label: string;
  connectedAt: number;
  requestCount: number;
  bytesSent: number;
}

// --- Runtime validation helpers ---

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPositiveStreamId(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= 0xffffffff;
}

function isValidByteLength(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max;
}

function isShareAppId(value: unknown): value is ShareAppId {
  return value === 'pck' || value === 'elements' || value === 'pck-diff';
}

interface JsonStreamEntry {
  assembler: StreamAssembler;
  encoding: JsonEncoding;
}

function isJsonEncoding(value: unknown): value is JsonEncoding | undefined {
  return value === undefined || value === 'raw' || value === 'gzip';
}

function totalAssemblerBytes(map: Map<number, JsonStreamEntry>): number {
  let total = 0;
  for (const entry of map.values()) total += entry.assembler.totalLength;
  return total;
}

// --- Wire control messages ---

type ClientControlMsg =
  | { t: 'hello'; protocolVersion: number; app: ShareAppId }
  | { t: 'req'; reqId: number; method: string; params?: unknown }
  | { t: 'cancel'; reqId: number }
  | { t: 'bye' }
  | { t: 'json_start'; msgId: number; byteLength: number; encoding?: JsonEncoding };

type HostControlMsg =
  | { t: 'welcome'; protocolVersion: number; app: ShareAppId; guestLabel: string }
  | { t: 'event'; name: string; payload: unknown }
  | { t: 'res_json'; reqId: number; payload: unknown }
  | { t: 'res_bytes_start'; reqId: number; byteLength: number }
  | { t: 'res_err'; reqId: number; code: ShareErrorCode; message: string }
  | { t: 'bye'; reason?: string }
  | { t: 'json_start'; msgId: number; byteLength: number; encoding?: JsonEncoding };

// --- Host ---

export type HostMethodResult =
  | { kind: 'json'; value: unknown; target?: string; bytes?: number }
  | { kind: 'bytes'; data: Uint8Array; target?: string };

export interface HostMethodContext {
  guestId: string;
  guestLabel: string;
  signal: AbortSignal;
}

export type HostMethodHandler = (
  params: unknown,
  ctx: HostMethodContext,
) => Promise<HostMethodResult>;

export interface ShareHostOptions {
  app: ShareAppId;
  transport: ShareTransportFactory;
  transportOptions?: TransportOptions;
  chunkSize?: number;
  maxJsonStreamBytes?: number;
  maxConcurrentRequests?: number;
  handshakeTimeoutMs?: number;
  /** Events pushed to every guest immediately after a valid handshake. */
  getInitialEvents?: () => Array<{ name: string; payload: unknown }>;
  onGuestsChange?: (guests: ShareGuestInfo[]) => void;
  onActivity?: (entry: ShareActivityEntry) => void;
  onError?: (err: Error) => void;
}

interface ConnectedGuest {
  info: ShareGuestInfo;
  conn: PeerConnection;
  ready: boolean;
  closed: boolean;
  msgIdCounter: number;
  inFlight: Map<number, AbortController>;
  jsonAssemblers: Map<number, JsonStreamEntry>;
  unsubs: Array<() => void>;
}

export class ShareHostSession {
  private hostTransport: HostTransport | null = null;
  private methods = new Map<string, HostMethodHandler>();
  private guests = new Map<string, ConnectedGuest>();
  private guestCounter = 0;
  private activityCounter = 0;
  private transportUnsubs: Array<() => void> = [];
  private stopped = false;

  constructor(private readonly opts: ShareHostOptions) {}

  get roomCode(): string | null {
    return this.hostTransport?.roomCode ?? null;
  }

  registerMethod(name: string, handler: HostMethodHandler): void {
    this.methods.set(name, handler);
  }

  async start(): Promise<string> {
    if (this.hostTransport) return this.hostTransport.roomCode;
    this.stopped = false;
    const host = await this.opts.transport.createHost(this.opts.transportOptions);
    if (this.stopped) {
      host.close();
      throw new Error('Share session stopped while starting');
    }
    this.hostTransport = host;
    this.transportUnsubs.push(
      host.onPeer((conn) => this.acceptGuest(conn)),
      host.onError((err) => this.opts.onError?.(err)),
    );
    return host.roomCode;
  }

  stop(): void {
    this.stopped = true;
    for (const unsub of this.transportUnsubs) unsub();
    this.transportUnsubs = [];

    for (const guest of this.guests.values()) {
      this.teardownGuest(guest, { sendBye: true });
    }
    this.guests.clear();
    this.emitGuests();

    this.hostTransport?.close();
    this.hostTransport = null;
  }

  getGuests(): ShareGuestInfo[] {
    return [...this.guests.values()]
      .filter((g) => g.ready)
      .map((g) => ({ ...g.info }));
  }

  /** Push an event to all ready guests. */
  broadcastEvent(name: string, payload: unknown): void {
    for (const guest of this.guests.values()) {
      if (!guest.ready || guest.closed) continue;
      this.sendEvent(guest, name, payload);
    }
  }

  private sendEvent(guest: ConnectedGuest, name: string, payload: unknown): void {
    void sendJsonMessage(
      guest.conn,
      { t: 'event', name, payload } satisfies HostControlMsg,
      () => ++guest.msgIdCounter,
      { chunkSize: this.opts.chunkSize, isClosed: () => guest.closed },
    ).then(
      () => {
        this.emitActivity({
          guestId: guest.info.id,
          guestLabel: guest.info.label,
          action: 'event_sent',
          name,
        });
      },
      (err) => {
        if (guest.closed) return;
        this.emitActivity({
          guestId: guest.info.id,
          guestLabel: guest.info.label,
          action: 'request_error',
          name,
          error: err instanceof Error ? err.message : String(err),
        });
      },
    );
  }

  private acceptGuest(conn: PeerConnection): void {
    const seq = ++this.guestCounter;
    // Use an internal unique id so duplicate PeerJS peerIds never collide.
    const guestId = `guest-${seq}`;
    const label = `Guest #${seq}`;
    const guest: ConnectedGuest = {
      info: {
        id: guestId,
        label,
        connectedAt: Date.now(),
        requestCount: 0,
        bytesSent: 0,
      },
      conn,
      ready: false,
      closed: false,
      msgIdCounter: 0,
      inFlight: new Map(),
      jsonAssemblers: new Map(),
      unsubs: [],
    };
    this.guests.set(guestId, guest);

    const handshakeTimeout = setTimeout(() => {
      if (!guest.ready && this.guests.has(guestId)) {
        this.sendError(guest, 0, 'TIMEOUT', 'Handshake timed out');
        this.rejectGuest(guest);
      }
    }, this.opts.handshakeTimeoutMs ?? DEFAULT_HANDSHAKE_TIMEOUT_MS);
    guest.unsubs.push(() => clearTimeout(handshakeTimeout));

    guest.unsubs.push(
      conn.onMessage((raw) => {
        this.handleRawMessage(guest, raw);
      }),
      conn.onClose(() => {
        if (this.guests.get(guestId) !== guest) return;
        const wasReady = guest.ready;
        this.guests.delete(guestId);
        this.teardownGuest(guest, { sendBye: false });
        if (wasReady) {
          this.emitGuests();
          this.emitActivity({
            guestId: guest.info.id,
            guestLabel: guest.info.label,
            action: 'disconnected',
          });
        }
      }),
    );
  }

  private rejectGuest(guest: ConnectedGuest): void {
    if (this.guests.get(guest.info.id) === guest) {
      this.guests.delete(guest.info.id);
    }
    // Defer closing briefly so the preceding res_err frame flushes ahead of close.
    const timer = setTimeout(() => this.teardownGuest(guest, { sendBye: false }), 250);
    guest.unsubs.push(() => clearTimeout(timer));
  }

  private teardownGuest(guest: ConnectedGuest, { sendBye }: { sendBye: boolean }): void {
    if (guest.closed) return;
    guest.closed = true;
    for (const ctrl of guest.inFlight.values()) ctrl.abort();
    guest.inFlight.clear();
    guest.jsonAssemblers.clear();
    for (const unsub of guest.unsubs) unsub();
    guest.unsubs = [];
    if (sendBye) {
      try {
        guest.conn.send(
          JSON.stringify({ t: 'bye', reason: 'Host stopped sharing' } satisfies HostControlMsg),
        );
      } catch {
        // Ignore send errors while tearing down.
      }
    }
    guest.conn.close();
  }

  private handleRawMessage(guest: ConnectedGuest, raw: string | ArrayBuffer): void {
    if (guest.closed) return;
    if (typeof raw === 'string') {
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        this.sendError(guest, 0, 'BAD_PROTOCOL', 'Invalid JSON message');
        this.rejectGuest(guest);
        return;
      }
      this.handleControl(guest, parsed);
      return;
    }

    if (!guest.ready) {
      this.sendError(guest, 0, 'BAD_PROTOCOL', 'Binary frame rejected before handshake');
      this.rejectGuest(guest);
      return;
    }

    let frame;
    try {
      frame = decodeFrame(raw);
    } catch (err) {
      this.sendError(guest, 0, 'BAD_PROTOCOL', err instanceof Error ? err.message : String(err));
      this.rejectGuest(guest);
      return;
    }
    if (frame.kind !== FRAME_KIND_JSON) {
      this.sendError(guest, 0, 'BAD_PROTOCOL', `Unexpected frame kind: ${frame.kind}`);
      this.rejectGuest(guest);
      return;
    }
    const entry = guest.jsonAssemblers.get(frame.streamId);
    if (!entry) return;
    try {
      if (entry.assembler.push(frame.offset, frame.payload)) {
        guest.jsonAssemblers.delete(frame.streamId);
        const maxBytes = this.opts.maxJsonStreamBytes ?? MAX_JSON_STREAM_BYTES;
        this.handleControl(
          guest,
          decodeJsonPayload(entry.assembler.buffer, entry.encoding, maxBytes),
        );
      }
    } catch (err) {
      guest.jsonAssemblers.delete(frame.streamId);
      this.sendError(guest, 0, 'BAD_PROTOCOL', err instanceof Error ? err.message : String(err));
      this.rejectGuest(guest);
    }
  }

  private handleControl(guest: ConnectedGuest, raw: unknown): void {
    if (!isRecord(raw) || typeof raw.t !== 'string') {
      this.sendError(guest, 0, 'BAD_PROTOCOL', 'Malformed control message');
      this.rejectGuest(guest);
      return;
    }

    const msg = raw as Partial<ClientControlMsg> & { t: string };

    if (msg.t === 'bye') {
      if (this.guests.get(guest.info.id) === guest) this.guests.delete(guest.info.id);
      const wasReady = guest.ready;
      this.teardownGuest(guest, { sendBye: false });
      if (wasReady) {
        this.emitGuests();
        this.emitActivity({
          guestId: guest.info.id,
          guestLabel: guest.info.label,
          action: 'disconnected',
        });
      }
      return;
    }

    if (msg.t === 'hello') {
      if (guest.ready) {
        this.sendError(guest, 0, 'BAD_PROTOCOL', 'Duplicate handshake');
        this.rejectGuest(guest);
        return;
      }
      if (msg.protocolVersion !== PROTOCOL_VERSION) {
        this.sendError(
          guest,
          0,
          'BAD_PROTOCOL',
          `Protocol mismatch: expected v${PROTOCOL_VERSION}, got v${String(msg.protocolVersion)}`,
        );
        this.rejectGuest(guest);
        return;
      }
      if (msg.app !== this.opts.app) {
        this.sendError(
          guest,
          0,
          'WRONG_APP',
          `Invite link is for "${this.opts.app}", not "${String(msg.app)}"`,
        );
        this.rejectGuest(guest);
        return;
      }
      guest.ready = true;
      guest.conn.send(
        JSON.stringify({
          t: 'welcome',
          protocolVersion: PROTOCOL_VERSION,
          app: this.opts.app,
          guestLabel: guest.info.label,
        } satisfies HostControlMsg),
      );
      this.emitGuests();
      this.emitActivity({
        guestId: guest.info.id,
        guestLabel: guest.info.label,
        action: 'connected',
      });
      for (const ev of this.opts.getInitialEvents?.() ?? []) {
        this.sendEvent(guest, ev.name, ev.payload);
      }
      return;
    }

    if (!guest.ready) {
      this.sendError(guest, 0, 'BAD_PROTOCOL', 'Handshake required before requests');
      this.rejectGuest(guest);
      return;
    }

    if (msg.t === 'json_start') {
      const maxBytes = this.opts.maxJsonStreamBytes ?? MAX_JSON_STREAM_BYTES;
      if (
        !isPositiveStreamId(msg.msgId) ||
        !isValidByteLength(msg.byteLength, maxBytes) ||
        !isJsonEncoding(msg.encoding)
      ) {
        this.sendError(guest, 0, 'BAD_PROTOCOL', 'Invalid json_start header');
        this.rejectGuest(guest);
        return;
      }
      if (guest.jsonAssemblers.has(msg.msgId)) {
        this.sendError(guest, 0, 'BAD_PROTOCOL', `Duplicate json stream id: ${msg.msgId}`);
        this.rejectGuest(guest);
        return;
      }
      if (
        guest.jsonAssemblers.size >= MAX_CONCURRENT_JSON_STREAMS ||
        totalAssemblerBytes(guest.jsonAssemblers) + msg.byteLength > MAX_AGGREGATE_JSON_BYTES
      ) {
        this.sendError(guest, 0, 'BUSY', 'Too many concurrent JSON streams');
        this.rejectGuest(guest);
        return;
      }
      try {
        guest.jsonAssemblers.set(msg.msgId, {
          assembler: new StreamAssembler(msg.byteLength, maxBytes),
          encoding: msg.encoding ?? 'raw',
        });
      } catch (err) {
        this.sendError(guest, 0, 'BAD_PROTOCOL', err instanceof Error ? err.message : String(err));
        this.rejectGuest(guest);
      }
      return;
    }

    if (msg.t === 'cancel') {
      if (!isPositiveStreamId(msg.reqId)) return;
      const ctrl = guest.inFlight.get(msg.reqId);
      if (ctrl) {
        ctrl.abort();
        guest.inFlight.delete(msg.reqId);
        this.emitActivity({
          guestId: guest.info.id,
          guestLabel: guest.info.label,
          action: 'cancelled',
        });
      }
      return;
    }

    if (msg.t === 'req') {
      if (!isPositiveStreamId(msg.reqId) || typeof msg.method !== 'string') {
        this.sendError(guest, 0, 'BAD_PROTOCOL', 'Invalid request envelope');
        this.rejectGuest(guest);
        return;
      }
      if (guest.inFlight.has(msg.reqId)) {
        this.sendError(guest, msg.reqId, 'BAD_PROTOCOL', `Duplicate request id: ${msg.reqId}`);
        return;
      }
      const maxReqs = this.opts.maxConcurrentRequests ?? MAX_CONCURRENT_REQUESTS;
      if (guest.inFlight.size >= maxReqs) {
        this.sendError(guest, msg.reqId, 'BUSY', 'Too many concurrent requests');
        return;
      }
      void this.handleRequest(guest, msg.reqId, msg.method, msg.params);
      return;
    }

    this.sendError(guest, 0, 'BAD_PROTOCOL', `Unknown message type: ${String(raw.t)}`);
    this.rejectGuest(guest);
  }

  private async handleRequest(
    guest: ConnectedGuest,
    reqId: number,
    method: string,
    params: unknown,
  ): Promise<void> {
    const handler = this.methods.get(method);
    if (!handler) {
      this.sendError(guest, reqId, 'NOT_FOUND', `Unknown method: ${method}`);
      return;
    }

    const ctrl = new AbortController();
    guest.inFlight.set(reqId, ctrl);
    const startedAt = Date.now();
    guest.info.requestCount += 1;

    try {
      const result = await handler(params, {
        guestId: guest.info.id,
        guestLabel: guest.info.label,
        signal: ctrl.signal,
      });

      if (ctrl.signal.aborted || guest.closed) return;

      if (result.kind === 'json') {
        await sendJsonMessage(
          guest.conn,
          { t: 'res_json', reqId, payload: result.value } satisfies HostControlMsg,
          () => ++guest.msgIdCounter,
          { chunkSize: this.opts.chunkSize, signal: ctrl.signal, isClosed: () => guest.closed },
        );
        const bytes = result.bytes ?? 0;
        guest.info.bytesSent += bytes;
        this.emitGuests();
        this.emitActivity({
          guestId: guest.info.id,
          guestLabel: guest.info.label,
          action: 'request',
          name: method,
          target: result.target,
          bytes: result.bytes,
          durationMs: Date.now() - startedAt,
        });
        return;
      }

      guest.conn.send(
        JSON.stringify({
          t: 'res_bytes_start',
          reqId,
          byteLength: result.data.byteLength,
        } satisfies HostControlMsg),
      );

      const completed = await sendChunked(guest.conn, FRAME_KIND_BINARY, reqId, result.data, {
        chunkSize: this.opts.chunkSize,
        signal: ctrl.signal,
        isClosed: () => guest.closed,
      });
      if (!completed) return;

      guest.info.bytesSent += result.data.byteLength;
      this.emitGuests();
      this.emitActivity({
        guestId: guest.info.id,
        guestLabel: guest.info.label,
        action: 'request',
        name: method,
        target: result.target,
        bytes: result.data.byteLength,
        durationMs: Date.now() - startedAt,
      });
    } catch (err) {
      if (ctrl.signal.aborted || guest.closed) return;
      const rpcErr =
        err instanceof ShareRpcError
          ? err
          : new ShareRpcError('FAILED', err instanceof Error ? err.message : String(err));
      this.sendError(guest, reqId, rpcErr.code, rpcErr.message);
      this.emitGuests();
      this.emitActivity({
        guestId: guest.info.id,
        guestLabel: guest.info.label,
        action: 'request_error',
        name: method,
        durationMs: Date.now() - startedAt,
        error: rpcErr.message,
      });
    } finally {
      if (guest.inFlight.get(reqId) === ctrl) {
        guest.inFlight.delete(reqId);
      }
    }
  }

  private sendError(
    guest: ConnectedGuest,
    reqId: number,
    code: ShareErrorCode,
    message: string,
  ): void {
    if (guest.closed) return;
    try {
      guest.conn.send(
        JSON.stringify({ t: 'res_err', reqId, code, message } satisfies HostControlMsg),
      );
    } catch {
      // Ignore send errors on closing channel.
    }
  }

  private emitGuests(): void {
    this.opts.onGuestsChange?.(this.getGuests());
  }

  private emitActivity(partial: Omit<ShareActivityEntry, 'id' | 'at'>): void {
    this.opts.onActivity?.({
      ...partial,
      id: ++this.activityCounter,
      at: Date.now(),
    });
  }
}

// --- Client ---

export interface ShareClientOptions {
  app: ShareAppId;
  roomCode: string;
  transport: ShareTransportFactory;
  transportOptions?: TransportOptions;
  chunkSize?: number;
  maxJsonStreamBytes?: number;
  maxBinaryStreamBytes?: number;
  handshakeTimeoutMs?: number;
  requestTimeoutMs?: number;
  onClose?: (reason?: string) => void;
}

interface PendingClientRequest {
  kind: 'json' | 'bytes';
  resolve: (value: unknown) => void;
  reject: (err: unknown) => void;
  assembler?: StreamAssembler;
  timer?: ReturnType<typeof setTimeout>;
}

export class ShareClientSession {
  private conn: PeerConnection | null = null;
  private reqIdCounter = 0;
  private msgIdCounter = 0;
  private pending = new Map<number, PendingClientRequest>();
  private eventHandlers = new Map<string, Set<(payload: unknown) => void>>();
  private jsonAssemblers = new Map<number, JsonStreamEntry>();
  private unsubs: Array<() => void> = [];
  private closed = false;
  private welcomeResolver: {
    resolve: (guestLabel: string) => void;
    reject: (err: unknown) => void;
    timer: ReturnType<typeof setTimeout>;
  } | null = null;

  guestLabel: string | null = null;

  constructor(private readonly opts: ShareClientOptions) {}

  onEvent(name: string, handler: (payload: unknown) => void): () => void {
    let set = this.eventHandlers.get(name);
    if (!set) {
      set = new Set();
      this.eventHandlers.set(name, set);
    }
    set.add(handler);
    return () => set?.delete(handler);
  }

  async connect(): Promise<void> {
    if (this.conn) return;
    this.closed = false;
    const conn = await this.opts.transport.connectClient(
      this.opts.roomCode,
      this.opts.transportOptions,
    );
    if (this.closed || this.opts.transportOptions?.signal?.aborted) {
      conn.close();
      throw new ShareDisconnectedError();
    }
    this.conn = conn;

    this.unsubs.push(
      conn.onMessage((raw) => this.handleRawMessage(raw)),
      conn.onClose(() => this.handleDisconnect()),
    );

    const handshakeTimeoutMs = this.opts.handshakeTimeoutMs ?? DEFAULT_HANDSHAKE_TIMEOUT_MS;
    const welcomePromise = new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (!this.welcomeResolver) return;
        this.welcomeResolver = null;
        const err = new ShareRpcError('TIMEOUT', 'Handshake timed out waiting for host');
        reject(err);
        this.handleDisconnect(err.message);
      }, handshakeTimeoutMs);
      this.welcomeResolver = { resolve, reject, timer };
    });

    conn.send(
      JSON.stringify({
        t: 'hello',
        protocolVersion: PROTOCOL_VERSION,
        app: this.opts.app,
      } satisfies ClientControlMsg),
    );

    this.guestLabel = await welcomePromise;
  }

  disconnect(): void {
    if (this.closed) return;
    if (this.conn) {
      try {
        this.conn.send(JSON.stringify({ t: 'bye' } satisfies ClientControlMsg));
      } catch {
        // Ignore send errors on disconnect.
      }
    }
    this.handleDisconnect('Disconnected');
  }

  requestJson<T>(method: string, params?: unknown, signal?: AbortSignal): Promise<T> {
    return this.sendRequest<T>('json', method, params, signal);
  }

  requestBytes(method: string, params?: unknown, signal?: AbortSignal): Promise<Uint8Array> {
    return this.sendRequest<Uint8Array>('bytes', method, params, signal);
  }

  private sendRequest<T>(
    kind: 'json' | 'bytes',
    method: string,
    params: unknown,
    signal?: AbortSignal,
  ): Promise<T> {
    const conn = this.conn;
    if (!conn || this.closed) {
      return Promise.reject(new ShareDisconnectedError());
    }
    if (signal?.aborted) {
      return Promise.reject(new ShareRpcError('CANCELLED', 'Request cancelled'));
    }
    const reqId = ++this.reqIdCounter;
    const timeoutMs = this.opts.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;

    return new Promise<T>((resolve, reject) => {
      let timer: ReturnType<typeof setTimeout> | undefined;

      const sendCancel = () => {
        try {
          conn.send(JSON.stringify({ t: 'cancel', reqId } satisfies ClientControlMsg));
        } catch {
          // Ignore send errors when cancelling.
        }
      };

      const clearResources = () => {
        if (timer !== undefined) {
          clearTimeout(timer);
          timer = undefined;
        }
        signal?.removeEventListener('abort', onAbort);
      };

      const onAbort = () => {
        if (!this.pending.delete(reqId)) return;
        clearResources();
        sendCancel();
        reject(new ShareRpcError('CANCELLED', 'Request cancelled'));
      };

      const wrappedResolve = (value: unknown) => {
        clearResources();
        resolve(value as T);
      };
      const wrappedReject = (err: unknown) => {
        clearResources();
        reject(err);
      };

      timer = setTimeout(() => {
        if (!this.pending.delete(reqId)) return;
        clearResources();
        sendCancel();
        reject(new ShareRpcError('TIMEOUT', `Request "${method}" timed out`));
      }, timeoutMs);

      signal?.addEventListener('abort', onAbort, { once: true });
      this.pending.set(reqId, { kind, resolve: wrappedResolve, reject: wrappedReject, timer });

      void sendJsonMessage(
        conn,
        { t: 'req', reqId, method, params } satisfies ClientControlMsg,
        () => ++this.msgIdCounter,
        { chunkSize: this.opts.chunkSize, signal, isClosed: () => this.closed },
      ).catch((err) => {
        if (this.pending.delete(reqId)) {
          wrappedReject(err);
        }
      });
    });
  }

  private handleDisconnect(reason?: string): void {
    if (this.closed) return;
    this.closed = true;

    for (const unsub of this.unsubs) unsub();
    this.unsubs = [];

    const err = new ShareDisconnectedError(reason ?? 'Host disconnected');
    if (this.welcomeResolver) {
      const { reject, timer } = this.welcomeResolver;
      clearTimeout(timer);
      this.welcomeResolver = null;
      reject(err);
    }
    for (const req of this.pending.values()) {
      if (req.timer !== undefined) clearTimeout(req.timer);
      req.reject(err);
    }
    this.pending.clear();
    this.jsonAssemblers.clear();

    const conn = this.conn;
    this.conn = null;
    conn?.close();

    this.opts.onClose?.(reason);
  }

  private totalPendingBinaryBytes(): number {
    let total = 0;
    for (const req of this.pending.values()) {
      if (req.assembler) total += req.assembler.totalLength;
    }
    return total;
  }

  private handleRawMessage(raw: string | ArrayBuffer): void {
    if (this.closed) return;
    if (typeof raw === 'string') {
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        this.handleDisconnect('Invalid JSON from host');
        return;
      }
      this.handleControl(parsed);
      return;
    }

    let frame;
    try {
      frame = decodeFrame(raw);
    } catch (err) {
      this.handleDisconnect(err instanceof Error ? err.message : 'Malformed frame from host');
      return;
    }

    if (frame.kind === FRAME_KIND_JSON) {
      const entry = this.jsonAssemblers.get(frame.streamId);
      if (!entry) return;
      try {
        if (entry.assembler.push(frame.offset, frame.payload)) {
          this.jsonAssemblers.delete(frame.streamId);
          const maxBytes = this.opts.maxJsonStreamBytes ?? MAX_JSON_STREAM_BYTES;
          this.handleControl(
            decodeJsonPayload(entry.assembler.buffer, entry.encoding, maxBytes),
          );
        }
      } catch (err) {
        this.jsonAssemblers.delete(frame.streamId);
        this.handleDisconnect(err instanceof Error ? err.message : 'Corrupt JSON stream from host');
      }
      return;
    }

    if (frame.kind === FRAME_KIND_BINARY) {
      const req = this.pending.get(frame.streamId);
      if (!req?.assembler) return;
      try {
        if (req.assembler.push(frame.offset, frame.payload)) {
          this.pending.delete(frame.streamId);
          req.resolve(req.assembler.buffer);
        }
      } catch (err) {
        this.pending.delete(frame.streamId);
        req.reject(err);
      }
      return;
    }

    this.handleDisconnect(`Unexpected frame kind from host: ${frame.kind}`);
  }

  private handleControl(raw: unknown): void {
    if (!isRecord(raw) || typeof raw.t !== 'string') {
      this.handleDisconnect('Malformed control message from host');
      return;
    }
    const msg = raw as Partial<HostControlMsg> & { t: string };

    if (msg.t === 'json_start') {
      const maxBytes = this.opts.maxJsonStreamBytes ?? MAX_JSON_STREAM_BYTES;
      if (
        !isPositiveStreamId(msg.msgId) ||
        !isValidByteLength(msg.byteLength, maxBytes) ||
        !isJsonEncoding(msg.encoding) ||
        this.jsonAssemblers.has(msg.msgId) ||
        this.jsonAssemblers.size >= MAX_CONCURRENT_JSON_STREAMS ||
        totalAssemblerBytes(this.jsonAssemblers) + msg.byteLength > MAX_AGGREGATE_JSON_BYTES
      ) {
        this.handleDisconnect('Invalid or excessive JSON stream from host');
        return;
      }
      try {
        this.jsonAssemblers.set(msg.msgId, {
          assembler: new StreamAssembler(msg.byteLength, maxBytes),
          encoding: msg.encoding ?? 'raw',
        });
      } catch (err) {
        this.handleDisconnect(err instanceof Error ? err.message : 'Invalid JSON stream');
      }
      return;
    }

    if (msg.t === 'bye') {
      this.handleDisconnect(typeof msg.reason === 'string' ? msg.reason : 'Host stopped sharing');
      return;
    }

    if (msg.t === 'welcome') {
      if (!this.welcomeResolver) return;
      const w = this.welcomeResolver;
      clearTimeout(w.timer);
      this.welcomeResolver = null;
      if (
        msg.protocolVersion !== PROTOCOL_VERSION ||
        !isShareAppId(msg.app) ||
        msg.app !== this.opts.app ||
        typeof msg.guestLabel !== 'string'
      ) {
        const err = new ShareRpcError('BAD_PROTOCOL', 'Invalid welcome handshake from host');
        w.reject(err);
        this.handleDisconnect(err.message);
        return;
      }
      w.resolve(msg.guestLabel);
      return;
    }

    if (msg.t === 'event') {
      if (typeof msg.name !== 'string') return;
      const handlers = this.eventHandlers.get(msg.name);
      if (!handlers) return;
      for (const h of handlers) h(msg.payload);
      return;
    }

    if (msg.t === 'res_err') {
      const code = typeof msg.code === 'string' ? (msg.code as ShareErrorCode) : 'FAILED';
      const message = typeof msg.message === 'string' ? msg.message : 'Host error';
      const err = new ShareRpcError(code, message);
      if (msg.reqId === 0 && this.welcomeResolver) {
        const w = this.welcomeResolver;
        clearTimeout(w.timer);
        this.welcomeResolver = null;
        w.reject(err);
        this.handleDisconnect(err.message);
        return;
      }
      if (!isPositiveStreamId(msg.reqId)) return;
      const req = this.pending.get(msg.reqId);
      if (!req) return;
      this.pending.delete(msg.reqId);
      req.reject(err);
      return;
    }

    if (msg.t === 'res_json') {
      if (!isPositiveStreamId(msg.reqId)) return;
      const req = this.pending.get(msg.reqId);
      if (!req) return;
      this.pending.delete(msg.reqId);
      req.resolve(msg.payload);
      return;
    }

    if (msg.t === 'res_bytes_start') {
      if (!isPositiveStreamId(msg.reqId)) return;
      const req = this.pending.get(msg.reqId);
      if (!req) return;
      const maxBytes = this.opts.maxBinaryStreamBytes ?? MAX_BINARY_STREAM_BYTES;
      if (
        req.kind !== 'bytes' ||
        req.assembler !== undefined ||
        !isValidByteLength(msg.byteLength, maxBytes) ||
        this.totalPendingBinaryBytes() + msg.byteLength > MAX_AGGREGATE_BINARY_BYTES
      ) {
        this.pending.delete(msg.reqId);
        req.reject(new ShareRpcError('BAD_PROTOCOL', 'Invalid or excessive binary stream header'));
        return;
      }
      if (msg.byteLength === 0) {
        this.pending.delete(msg.reqId);
        req.resolve(new Uint8Array(0));
        return;
      }
      try {
        req.assembler = new StreamAssembler(msg.byteLength, maxBytes);
      } catch (err) {
        this.pending.delete(msg.reqId);
        req.reject(err);
      }
    }
  }
}
