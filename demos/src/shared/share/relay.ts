/** Minimal HTTP + single-WebSocket relay client/host backed by `demos/relay-worker`. */

const ROOM_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // 32 chars (256 % 32 === 0)
const ROOM_CODE_LENGTH = 16; // 80 bits of entropy
const READY_TIMEOUT_MS = 10_000;

export const RELAY_BASE_URL: string | undefined =
  (import.meta.env.VITE_RELAY_URL as string | undefined)?.trim() || undefined;

export interface RelayUrls {
  httpBase: string;
  wsBase: string;
}

/** Validate and normalize the relay Worker origin URL (no path prefix allowed). */
export function normalizeRelayUrl(raw: string): RelayUrls {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`Invalid relay URL: ${raw}`);
  }
  if (!['http:', 'https:', 'ws:', 'wss:'].includes(parsed.protocol)) {
    throw new Error(`Unsupported relay URL scheme: ${parsed.protocol}`);
  }
  if (parsed.pathname !== '/' && parsed.pathname !== '') {
    throw new Error(`Relay URL must not include a path prefix: ${parsed.pathname}`);
  }
  const secure = parsed.protocol === 'https:' || parsed.protocol === 'wss:';
  return {
    httpBase: `${secure ? 'https:' : 'http:'}//${parsed.host}`,
    wsBase: `${secure ? 'wss:' : 'ws:'}//${parsed.host}`,
  };
}

const GUEST_ID_LENGTH = 8;
/** Query parameter carrying the guest tab id on guest requests; stripped before the host handler. */
export const GUEST_ID_PARAM = '_g';

function randomCode(length: number): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += ROOM_CODE_ALPHABET[bytes[i] & 31];
  }
  return out;
}

export function generateRoomCode(): string {
  return randomCode(ROOM_CODE_LENGTH);
}

/** Random id of one guest tab, letting the host tell guests apart. */
export function generateGuestId(): string {
  return randomCode(GUEST_ID_LENGTH);
}

const MAX_GUEST_NAME_LENGTH = 40;

/** Make a name sent by a guest safe to show on one line; empty if nothing visible is left. */
export function cleanGuestName(raw: string): string {
  const visible = raw
    // Invisible characters, including the ones that reorder text around them.
    .replace(/[\p{Cf}\p{Cs}\p{Co}\p{Cn}\p{Default_Ignorable_Code_Point}]/gu, '')
    .replace(/[\s\p{Cc}]+/gu, ' ')
    .trim();
  return Array.from(visible).slice(0, MAX_GUEST_NAME_LENGTH).join('').trimEnd();
}

/** Usable names from a `guests` message, by guest id; relays without name support send none. */
function parseGuestNames(raw: unknown): Map<string, string> {
  const names = new Map<string, string>();
  if (typeof raw !== 'object' || raw === null) return names;
  for (const [id, value] of Object.entries(raw)) {
    const name = typeof value === 'string' ? cleanGuestName(value) : '';
    if (name) names.set(id, name);
  }
  return names;
}

export class RelayError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'RelayError';
  }
}

export class RelayOfflineError extends RelayError {
  constructor(message = 'Host is offline') {
    super(410, message);
    this.name = 'RelayOfflineError';
  }
}

export interface ShareActivityEntry {
  id: number;
  at: number;
  action:
    | 'request'
    | 'request_error'
    | 'cancelled'
    | 'manifest_changed'
    | 'guest_joined'
    | 'guest_left';
  /** Guest tab id that made the request or joined/left, when known. */
  guest?: string;
  target?: string;
  op?: string;
  bytes?: number;
  durationMs?: number;
  error?: string;
}

export interface ShareHttpResponse {
  status?: number;
  contentType?: string;
  body?: Uint8Array | string | null;
  error?: string;
  /** Optional label for the host activity log (e.g. `models.pck:path/to/file`). */
  target?: string;
}

export type ShareHostHandler = (
  op: string,
  query: Record<string, string>,
  signal: AbortSignal,
) => Promise<ShareHttpResponse>;

export interface ShareRelayHost {
  readonly roomCode: string;
  notifyManifestChanged(): void;
  stop(): void;
}

export interface StartRelayHostOptions {
  relayUrl: string;
  roomCode?: string;
  handler: ShareHostHandler;
  onActivity?: (entry: ShareActivityEntry) => void;
  /**
   * Tab ids of guests with an open event stream, and names of those that gave one;
   * sent by relays that support presence.
   */
  onGuests?: (ids: string[], names?: ReadonlyMap<string, string>) => void;
  onError?: (err: Error) => void;
  onClose?: () => void;
  signal?: AbortSignal;
  WebSocketImpl?: typeof WebSocket;
  fetchImpl?: typeof fetch;
}

function safeClose(ws: WebSocket): void {
  try {
    ws.close();
  } catch {
    // Already closed.
  }
}

function openHostSocket(
  wsUrl: string,
  wsCtor: typeof WebSocket,
  signal?: AbortSignal,
): Promise<{ ws: WebSocket; hostToken: string }> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const ws = new wsCtor(wsUrl);

    const timer = setTimeout(() => {
      fail(new Error('Timed out connecting to relay server'), true);
    }, READY_TIMEOUT_MS);

    const cleanup = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      ws.removeEventListener('message', onMessage);
      ws.removeEventListener('error', onError);
      ws.removeEventListener('close', onClose);
    };

    const fail = (err: Error, closeSocket: boolean) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (closeSocket) safeClose(ws);
      reject(err);
    };

    const onAbort = () => fail(new Error('Connection cancelled'), true);
    const onError = () => fail(new Error('Failed to connect to relay server'), true);
    const onClose = (ev: CloseEvent) => {
      fail(new Error(ev.reason || `Relay closed connection (${ev.code})`), false);
    };
    const onMessage = (ev: MessageEvent) => {
      if (settled) return;
      if (typeof ev.data !== 'string') {
        fail(new Error('Unexpected handshake frame from relay'), true);
        return;
      }
      try {
        const msg = JSON.parse(ev.data) as { t?: unknown; hostToken?: unknown };
        if (msg.t === 'ready' && typeof msg.hostToken === 'string' && msg.hostToken.length > 0) {
          settled = true;
          cleanup();
          resolve({ ws, hostToken: msg.hostToken });
          return;
        }
      } catch {
        // Fall through to error.
      }
      fail(new Error('Unexpected handshake response from relay'), true);
    };

    signal?.addEventListener('abort', onAbort, { once: true });
    ws.addEventListener('message', onMessage);
    ws.addEventListener('error', onError);
    ws.addEventListener('close', onClose);
    if (signal?.aborted) onAbort();
  });
}

function bodyByteLength(body: Uint8Array | string | null | undefined): number | undefined {
  if (body === null || body === undefined) return undefined;
  return typeof body === 'string' ? new TextEncoder().encode(body).byteLength : body.byteLength;
}

function encodeErrorHeader(message: string): string {
  // Slice by Unicode code points and normalize any lone surrogates before URI-encoding.
  const truncated = Array.from(message).slice(0, 200).join('');
  const safe = truncated.replace(
    /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g,
    '\uFFFD',
  );
  return encodeURIComponent(safe);
}

function decodeErrorHeader(raw: string | null, fallback: string): string {
  if (!raw) return fallback;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** Connect a browser host tab to the HTTP relay Worker over one WebSocket. */
export async function startRelayHost(opts: StartRelayHostOptions): Promise<ShareRelayHost> {
  const { httpBase, wsBase } = normalizeRelayUrl(opts.relayUrl);
  const roomCode = opts.roomCode ?? generateRoomCode();
  const wsCtor = opts.WebSocketImpl ?? WebSocket;
  const fetchFn = opts.fetchImpl ?? fetch;
  const openState = wsCtor.OPEN ?? 1;

  const { ws, hostToken } = await openHostSocket(
    `${wsBase}/room/${encodeURIComponent(roomCode)}/host`,
    wsCtor,
    opts.signal,
  );

  let closed = false;
  let nextActivityId = 1;
  const inflight = new Map<string, AbortController>();

  const emitActivity = (entry: Omit<ShareActivityEntry, 'id' | 'at'>) => {
    opts.onActivity?.({ id: nextActivityId++, at: Date.now(), ...entry });
  };

  const postReply = async (id: string, res: ShareHttpResponse, signal: AbortSignal) => {
    const headers: Record<string, string> = {
      'X-Host-Token': hostToken,
      'X-Share-Status': String(res.status ?? 200),
    };
    if (res.contentType) headers['Content-Type'] = res.contentType;
    if (res.error) headers['X-Share-Error'] = encodeErrorHeader(res.error);
    // Cast Uint8Array to BodyInit to satisfy stricter DOM lib typing.
    const body = res.body === undefined ? null : (res.body as BodyInit | null);
    const replyRes = await fetchFn(
      `${httpBase}/room/${encodeURIComponent(roomCode)}/reply/${encodeURIComponent(id)}`,
      {
        method: 'POST',
        headers,
        body,
        signal,
      },
    );
    if (!replyRes.ok) {
      throw new RelayError(replyRes.status, `Relay rejected reply (HTTP ${replyRes.status})`);
    }
  };

  const handleRequest = async (
    id: string,
    op: string,
    query: Record<string, string>,
    guest: string | undefined,
  ) => {
    if (inflight.has(id)) return;
    const ctrl = new AbortController();
    inflight.set(id, ctrl);
    const started = performance.now();
    try {
      const res = await opts.handler(op, query, ctrl.signal);
      if (ctrl.signal.aborted || closed) return;
      try {
        await postReply(id, res, ctrl.signal);
      } catch (postErr) {
        if (ctrl.signal.aborted || closed) return;
        const message = postErr instanceof Error ? postErr.message : String(postErr);
        emitActivity({ action: 'request_error', guest, op, target: res.target, error: message });
        return;
      }
      if ((res.status ?? 200) >= 400) {
        emitActivity({
          action: 'request_error',
          guest,
          op,
          target: res.target,
          error: res.error ?? `HTTP ${res.status}`,
        });
      } else {
        emitActivity({
          action: 'request',
          guest,
          op,
          target: res.target,
          bytes: bodyByteLength(res.body),
          durationMs: Math.round(performance.now() - started),
        });
      }
    } catch (err) {
      if (ctrl.signal.aborted || closed) return;
      const message = err instanceof Error ? err.message : String(err);
      emitActivity({ action: 'request_error', guest, op, error: message });
      try {
        await postReply(id, { status: 500, error: message, body: null }, ctrl.signal);
      } catch {
        // Request may have already expired on the relay.
      }
    } finally {
      inflight.delete(id);
    }
  };

  ws.addEventListener('message', (ev) => {
    if (closed || typeof ev.data !== 'string') return;
    let msg: { t?: unknown; id?: unknown; op?: unknown; query?: unknown; ids?: unknown; names?: unknown };
    try {
      msg = JSON.parse(ev.data) as typeof msg;
    } catch {
      return;
    }
    if (msg.t === 'guests' && Array.isArray(msg.ids)) {
      opts.onGuests?.(
        msg.ids.filter((g): g is string => typeof g === 'string'),
        parseGuestNames(msg.names),
      );
      return;
    }
    if (msg.t === 'cancel' && typeof msg.id === 'string') {
      const ctrl = inflight.get(msg.id);
      if (ctrl) {
        ctrl.abort();
        inflight.delete(msg.id);
        emitActivity({ action: 'cancelled' });
      }
      return;
    }
    if (msg.t === 'req' && typeof msg.id === 'string' && typeof msg.op === 'string') {
      const query: Record<string, string> = {};
      if (msg.query && typeof msg.query === 'object') {
        for (const [k, v] of Object.entries(msg.query as Record<string, unknown>)) {
          if (typeof v === 'string') query[k] = v;
        }
      }
      const guest = query[GUEST_ID_PARAM] || undefined;
      delete query[GUEST_ID_PARAM];
      void handleRequest(msg.id, msg.op, query, guest);
    }
  });

  ws.addEventListener('close', () => {
    if (closed) return;
    closed = true;
    for (const ctrl of inflight.values()) ctrl.abort();
    inflight.clear();
    opts.onError?.(new Error('Relay connection closed unexpectedly'));
    opts.onClose?.();
  });

  ws.addEventListener('error', () => {
    if (closed) return;
    opts.onError?.(new Error('Relay connection error'));
  });

  return {
    roomCode,
    notifyManifestChanged() {
      if (closed || ws.readyState !== openState) return;
      try {
        ws.send(JSON.stringify({ t: 'manifest_changed' }));
        emitActivity({ action: 'manifest_changed' });
      } catch {
        // Socket may be closing.
      }
    },
    stop() {
      if (closed) return;
      closed = true;
      for (const ctrl of inflight.values()) ctrl.abort();
      inflight.clear();
      safeClose(ws);
    },
  };
}

/** Address at which the relay passes a request on to the host. */
export function relayRequestUrl(
  relayUrl: string,
  roomCode: string,
  op: string,
  query?: Record<string, string>,
  guestId?: string,
): string {
  const { httpBase } = normalizeRelayUrl(relayUrl);
  const params = new URLSearchParams(query);
  // A query parameter rather than a header: relays forward the query to the host verbatim,
  // and a custom header would need CORS preflight support from the relay.
  if (guestId) params.set(GUEST_ID_PARAM, guestId);
  const qs = params.size > 0 ? `?${params.toString()}` : '';
  return `${httpBase}/room/${encodeURIComponent(roomCode)}/r/${encodeURIComponent(op)}${qs}`;
}

/** Issue a standard HTTP GET request to the host through the relay Worker. */
export async function fetchRelay(
  relayUrl: string,
  roomCode: string,
  op: string,
  query?: Record<string, string>,
  opts?: { signal?: AbortSignal; fetchImpl?: typeof fetch; guestId?: string },
): Promise<Response> {
  const fetchFn = opts?.fetchImpl ?? fetch;
  const res = await fetchFn(relayRequestUrl(relayUrl, roomCode, op, query, opts?.guestId), {
    signal: opts?.signal,
  });
  if (!res.ok) {
    const errMsg = decodeErrorHeader(res.headers.get('X-Share-Error'), `HTTP ${res.status}`);
    if (res.status === 410) throw new RelayOfflineError(errMsg);
    throw new RelayError(res.status, errMsg);
  }
  return res;
}

/** Header the share relay sets to the host reply's length; absent with older relays. */
export function responseSize(res: Response): number | null {
  const raw = res.headers.get('X-Share-Size');
  if (raw === null || !/^\d+$/.test(raw)) return null;
  return Number(raw);
}

/** Read the whole body, reporting how many bytes have arrived. */
export async function readBody(
  res: Response,
  onChunk: (received: number) => void,
): Promise<Uint8Array<ArrayBuffer>> {
  if (!res.body) return new Uint8Array(await res.arrayBuffer());
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.byteLength;
    onChunk(received);
  }
  const out = new Uint8Array(received);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

export interface RelayEventHandlers {
  onOpen?: () => void;
  onManifestChanged?: () => void;
  onHostOffline?: () => void;
  onError?: () => void;
}

/** Subscribe to lightweight SSE notifications (`manifest`, `host_offline`) for a room. */
export function subscribeRelayEvents(
  relayUrl: string,
  roomCode: string,
  handlers: RelayEventHandlers,
  opts: {
    guestId?: string;
    guestName?: string | null;
    EventSourceImpl?: typeof EventSource;
  } = {},
): () => void {
  const { guestId, guestName, EventSourceImpl = EventSource } = opts;
  const { httpBase } = normalizeRelayUrl(relayUrl);
  const params = new URLSearchParams();
  if (guestId) params.set('g', guestId);
  if (guestName) params.set('n', guestName);
  const qs = params.size > 0 ? `?${params.toString()}` : '';
  const es = new EventSourceImpl(`${httpBase}/room/${encodeURIComponent(roomCode)}/events${qs}`);
  es.addEventListener('open', () => handlers.onOpen?.());
  es.addEventListener('manifest', () => handlers.onManifestChanged?.());
  es.addEventListener('host_offline', () => {
    handlers.onHostOffline?.();
    es.close();
  });
  es.addEventListener('error', () => handlers.onError?.());
  return () => es.close();
}
