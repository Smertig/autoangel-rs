/**
 * Minimal Cloudflare Worker + Durable Object (Workers Free tier, no card needed)
 * that bridges standard HTTP guest requests to a browser host tab over one WebSocket.
 *
 * Zero SQLite storage writes, zero custom chunking or binary multiplexing:
 *   - Guest: GET  /room/:code/r/:op?...       -> streamed HTTP response from host
 *            GET  /room/:code/events?g=<id>&n=<name>
 *                                             -> SSE stream ("manifest", "host_offline");
 *                                                `g` identifies the guest tab for presence,
 *                                                `n` is an optional self-chosen display name
 *   - Host:  GET  /room/:code/host (WS)       -> receives {"t":"req","id","op","query"}
 *                                                and {"t":"cancel","id"}; sends {"t":"manifest_changed"};
 *                                                receives {"t":"guests","ids","names"} on connect and
 *                                                on change; `names` maps ids to names, if given
 *            POST /room/:code/reply/:id       -> streams response body (Header: X-Host-Token);
 *                                                its Content-Length reaches the guest as X-Share-Size
 *
 * Note: Origin checks only deter cross-origin browser hotlinking, not auth.
 */

import { DurableObject } from 'cloudflare:workers';

const DEFAULT_ALLOWED_ORIGINS = ['https://smertig.github.io'];
const ROOM_CODE_RE = /^[A-Za-z0-9_-]{8,32}$/;
const OP_RE = /^[A-Za-z0-9_-]{1,32}$/;
const REQ_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const GUEST_ID_RE = /^[A-Za-z0-9_-]{4,32}$/;
// Only bounds the message size; the host cleans names before showing them.
const MAX_GUEST_NAME_LENGTH = 120;
const MAX_INFLIGHT_REQUESTS = 32;
const MAX_SSE_CLIENTS = 16;
const REQUEST_TIMEOUT_MS = 30_000;
const STREAM_IDLE_TIMEOUT_MS = 30_000;
const SSE_WRITE_TIMEOUT_MS = 5_000;
const WS_OPEN = 1;

const textEncoder = new TextEncoder();

function getAllowedOrigins(env) {
  if (!env.ALLOWED_ORIGINS) return DEFAULT_ALLOWED_ORIGINS;
  return env.ALLOWED_ORIGINS.split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin');
  const allowed = origin && getAllowedOrigins(env).includes(origin);
  if (!allowed) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Host-Token, X-Share-Status, X-Share-Error',
    'Access-Control-Expose-Headers': 'X-Share-Error, X-Share-Size',
    Vary: 'Origin',
  };
}

function withCors(response, request, env) {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(corsHeaders(request, env))) {
    headers.set(k, v);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function jsonError(status, message) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json', 'X-Share-Error': message },
  });
}

function randomHex(bytes = 16) {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function safeClose(ws, code, reason) {
  try {
    if (typeof code === 'number' && (code === 1000 || (code >= 3000 && code <= 4999))) {
      ws.close(code, reason);
    } else {
      ws.close();
    }
  } catch {
    // Socket may already be closed.
  }
}

function parseReplyStatus(header) {
  if (!header) return 200;
  const n = Number(header);
  if (!Number.isInteger(n) || n < 200 || n > 599) return 200;
  return n;
}

function sanitizeHeaderValue(value) {
  return String(value ?? '').replace(/[\r\n]/g, ' ').slice(0, 1024);
}

function writeWithTimeout(writer, chunk, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('SSE write timeout')), ms);
  });
  return Promise.race([writer.write(chunk), timeout]).finally(() => clearTimeout(timer));
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      const origin = request.headers.get('Origin');
      if (origin && !getAllowedOrigins(env).includes(origin)) {
        return new Response('Forbidden origin', { status: 403 });
      }
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }

    const url = new URL(request.url);
    if (url.pathname === '/health') {
      return withCors(new Response('ok', { status: 200 }), request, env);
    }

    const match = url.pathname.match(/^\/room\/([^/]+)\/(.+)$/);
    if (!match || !ROOM_CODE_RE.test(match[1])) {
      return withCors(jsonError(404, 'Not found'), request, env);
    }

    const origin = request.headers.get('Origin');
    if (origin && !getAllowedOrigins(env).includes(origin)) {
      return jsonError(403, 'Forbidden origin');
    }

    const roomCode = match[1];
    const stub = env.ROOMS.get(env.ROOMS.idFromName(roomCode));
    const response = await stub.fetch(request);
    // Do not wrap WebSocket 101 upgrades in a new Response.
    if (response.status === 101) return response;
    return withCors(response, request, env);
  },
};

export class ShareRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    /**
     * Tracks both pending (awaiting reply) and actively streaming requests
     * until completion, abort, host disconnect, or deadline expiry.
     * @type {Map<string, {
     *   hostId: string,
     *   state: 'pending' | 'streaming',
     *   timer: ReturnType<typeof setTimeout>,
     *   expire: () => void,
     *   resolve: (r: Response) => void,
     *   reject: (msg: string) => void,
     *   onAbortStream?: () => void,
     * }>}
     */
    this.inflight = new Map();
    /**
     * Coalescing SSE clients: at most one write in flight per client.
     * @type {Set<{ writer: WritableStreamDefaultWriter<Uint8Array>, guest: string, name: string, busy: boolean, dirty: boolean, closed: boolean }>}
     */
    this.sseClients = new Set();
  }

  getHost() {
    for (const ws of this.ctx.getWebSockets('host')) {
      const att = ws.deserializeAttachment();
      if (ws.readyState === WS_OPEN && !att?.closed) return ws;
    }
    return null;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const match = url.pathname.match(/^\/room\/[^/]+\/(.+)$/);
    const sub = match ? match[1] : '';

    if (sub === 'host' && request.method === 'GET') {
      return this.handleHostUpgrade(request);
    }
    if (sub === 'events' && request.method === 'GET') {
      return this.handleEvents(request);
    }
    if (sub.startsWith('r/') && request.method === 'GET') {
      const op = sub.slice(2);
      if (!OP_RE.test(op)) return jsonError(400, 'Invalid operation');
      return this.handleGuestRequest(request, op, url.searchParams);
    }
    if (sub.startsWith('reply/') && request.method === 'POST') {
      const reqId = sub.slice(6);
      if (!REQ_ID_RE.test(reqId)) return jsonError(400, 'Invalid request ID');
      return this.handleHostReply(request, reqId);
    }
    return jsonError(404, 'Not found');
  }

  handleHostUpgrade(request) {
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }
    if (this.getHost()) {
      return jsonError(409, 'Room code already in use');
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    const hostToken = randomHex(16);
    const hostId = randomHex(8);

    this.ctx.acceptWebSocket(server, ['host']);
    server.serializeAttachment({ token: hostToken, hostId, closed: false });
    try {
      server.send(JSON.stringify({ t: 'ready', hostToken }));
      server.send(this.guestsMessage());
    } catch {
      safeClose(server, 1011, 'Failed to send ready');
      this.cleanupHost(server);
      return jsonError(500, 'Failed to initialize host');
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  dropSseClient(client) {
    if (client.closed) return;
    client.closed = true;
    this.sseClients.delete(client);
    void client.writer.close().catch(() => {});
    this.notifyGuests();
  }

  /** Distinct guest tabs with an open event stream; a tab may briefly hold two while reconnecting. */
  guestsMessage() {
    const ids = new Set();
    const names = {};
    for (const client of this.sseClients) {
      if (client.closed) continue;
      ids.add(client.guest);
      if (client.name) names[client.guest] = client.name;
    }
    return JSON.stringify({ t: 'guests', ids: [...ids], names });
  }

  notifyGuests() {
    const host = this.getHost();
    if (!host) return;
    try {
      host.send(this.guestsMessage());
    } catch {
      // Host closed concurrently.
    }
  }

  pumpSseClient(client) {
    if (client.closed || client.busy || !client.dirty) return;
    client.busy = true;
    client.dirty = false;
    const frame = textEncoder.encode('event: manifest\ndata: {}\n\n');
    void writeWithTimeout(client.writer, frame, SSE_WRITE_TIMEOUT_MS)
      .then(() => {
        client.busy = false;
        if (client.dirty) this.pumpSseClient(client);
      })
      .catch(() => {
        this.dropSseClient(client);
      });
  }

  handleEvents(request) {
    if (!this.getHost()) {
      return jsonError(410, 'Host is offline');
    }
    if (this.sseClients.size >= MAX_SSE_CLIENTS) {
      return jsonError(429, 'Too many event listeners');
    }

    const { searchParams } = new URL(request.url);
    const guestParam = searchParams.get('g');
    const { readable, writable } = new TransformStream();
    const client = {
      writer: writable.getWriter(),
      // Clients that send no id (older builds) are counted as separate anonymous guests.
      guest: guestParam && GUEST_ID_RE.test(guestParam) ? guestParam : `anon-${randomHex(4)}`,
      name: (searchParams.get('n') ?? '').slice(0, MAX_GUEST_NAME_LENGTH),
      busy: true,
      dirty: false,
      closed: false,
    };
    this.sseClients.add(client);

    request.signal?.addEventListener('abort', () => this.dropSseClient(client), { once: true });
    this.notifyGuests();

    // Send an initial comment so EventSource emits `open` immediately.
    void writeWithTimeout(client.writer, textEncoder.encode(': ok\n\n'), SSE_WRITE_TIMEOUT_MS)
      .then(() => {
        client.busy = false;
        if (client.dirty) this.pumpSseClient(client);
      })
      .catch(() => {
        this.dropSseClient(client);
      });

    return new Response(readable, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
      },
    });
  }

  finishInflight(id) {
    const entry = this.inflight.get(id);
    if (!entry) return false;
    this.inflight.delete(id);
    clearTimeout(entry.timer);
    return true;
  }

  sendCancelToHost(hostId, id) {
    const activeHost = this.getHost();
    if (!activeHost) return;
    if (activeHost.deserializeAttachment()?.hostId !== hostId) return;
    try {
      activeHost.send(JSON.stringify({ t: 'cancel', id }));
    } catch {
      // Host closed concurrently.
    }
  }

  handleGuestRequest(request, op, searchParams) {
    const host = this.getHost();
    if (!host) return jsonError(410, 'Host is offline');
    const hostId = host.deserializeAttachment()?.hostId;
    if (!hostId) return jsonError(410, 'Host is offline');
    if (this.inflight.size >= MAX_INFLIGHT_REQUESTS) {
      return jsonError(429, 'Too many concurrent requests');
    }

    const id = randomHex(12);
    const query = Object.fromEntries(searchParams.entries());

    return new Promise((resolve) => {
      const expire = () => {
        const entry = this.inflight.get(id);
        if (!entry) return;
        this.finishInflight(id);
        this.sendCancelToHost(hostId, id);
        if (entry.state === 'streaming') {
          entry.onAbortStream?.();
        } else {
          resolve(jsonError(504, 'Host timed out'));
        }
      };

      const timer = setTimeout(expire, REQUEST_TIMEOUT_MS);

      this.inflight.set(id, {
        hostId,
        state: 'pending',
        timer,
        expire,
        resolve: (response) => resolve(response),
        reject: (message) => {
          const entry = this.inflight.get(id);
          if (!entry) return;
          this.finishInflight(id);
          if (entry.state === 'streaming') {
            entry.onAbortStream?.();
          } else {
            resolve(jsonError(410, message));
          }
        },
      });

      request.signal?.addEventListener(
        'abort',
        () => {
          const entry = this.inflight.get(id);
          if (!entry) return;
          this.finishInflight(id);
          this.sendCancelToHost(hostId, id);
          if (entry.state === 'streaming') {
            entry.onAbortStream?.();
          } else {
            resolve(jsonError(499, 'Client aborted'));
          }
        },
        { once: true },
      );

      try {
        host.send(JSON.stringify({ t: 'req', id, op, query }));
      } catch {
        this.finishInflight(id);
        this.cleanupHost(host);
        resolve(jsonError(410, 'Host disconnected'));
      }
    });
  }

  async handleHostReply(request, reqId) {
    const host = this.getHost();
    if (!host) return jsonError(410, 'Host is offline');

    const att = host.deserializeAttachment();
    const provided = request.headers.get('X-Host-Token') ?? '';
    if (!att?.token || !timingSafeEqualStr(provided, att.token)) {
      return jsonError(403, 'Invalid host token');
    }

    const entry = this.inflight.get(reqId);
    if (!entry || entry.state !== 'pending' || entry.hostId !== att.hostId) {
      return jsonError(404, 'Request expired or cancelled');
    }

    const status = parseReplyStatus(request.headers.get('X-Share-Status'));
    const headers = new Headers();
    const contentType = request.headers.get('Content-Type');
    if (contentType) headers.set('Content-Type', sanitizeHeaderValue(contentType));
    const shareError = request.headers.get('X-Share-Error');
    if (shareError) headers.set('X-Share-Error', sanitizeHeaderValue(shareError));
    // The streamed guest response loses the length; pass it on so guests can show progress.
    const contentLength = request.headers.get('Content-Length');
    if (contentLength && /^\d{1,15}$/.test(contentLength)) headers.set('X-Share-Size', contentLength);

    if (!request.body || status === 204 || status === 205 || status === 304) {
      this.finishInflight(reqId);
      entry.resolve(new Response(null, { status, headers }));
      return new Response('ok', { status: 200 });
    }

    const { readable, writable } = new TransformStream();
    const streamAbort = new AbortController();
    const resetIdleTimer = () => {
      if (!this.inflight.has(reqId)) return;
      clearTimeout(entry.timer);
      entry.timer = setTimeout(entry.expire, STREAM_IDLE_TIMEOUT_MS);
    };
    const progressTransform = new TransformStream({
      transform(chunk, controller) {
        resetIdleTimer();
        controller.enqueue(chunk);
      },
    });
    entry.state = 'streaming';
    entry.onAbortStream = () => streamAbort.abort();
    resetIdleTimer();
    entry.resolve(new Response(readable, { status, headers }));

    try {
      await request.body
        .pipeThrough(progressTransform)
        .pipeTo(writable, { signal: streamAbort.signal });
      return new Response('ok', { status: 200 });
    } catch {
      try {
        await writable.abort();
      } catch {
        // Stream already closed.
      }
      return jsonError(502, 'Stream interrupted');
    } finally {
      this.finishInflight(reqId);
    }
  }

  broadcastManifest() {
    for (const client of [...this.sseClients]) {
      if (client.closed) {
        this.sseClients.delete(client);
        continue;
      }
      client.dirty = true;
      this.pumpSseClient(client);
    }
  }

  cleanupHost(ws) {
    const att = ws.deserializeAttachment();
    if (att?.closed) return;
    ws.serializeAttachment({ ...att, closed: true });

    const closingHostId = att?.hostId;
    for (const entry of [...this.inflight.values()]) {
      if (!closingHostId || entry.hostId === closingHostId) {
        entry.reject('Host disconnected');
      }
    }

    // Only tear down SSE clients if no replacement host has taken over the room.
    if (this.getHost()) return;

    const frame = textEncoder.encode('event: host_offline\ndata: {}\n\n');
    for (const client of [...this.sseClients]) {
      if (client.closed) {
        this.sseClients.delete(client);
        continue;
      }
      client.closed = true;
      this.sseClients.delete(client);
      void writeWithTimeout(client.writer, frame, SSE_WRITE_TIMEOUT_MS)
        .catch(() => {})
        .finally(() => {
          void client.writer.close().catch(() => {});
        });
    }
  }

  async webSocketMessage(ws, message) {
    if (typeof message !== 'string') return;
    let msg;
    try {
      msg = JSON.parse(message);
    } catch {
      return;
    }
    if (msg && msg.t === 'manifest_changed') {
      this.broadcastManifest();
    }
  }

  async webSocketClose(ws, code, reason) {
    this.cleanupHost(ws);
    safeClose(ws, code, reason);
  }

  async webSocketError(ws) {
    this.cleanupHost(ws);
    safeClose(ws, 1011, 'WebSocket error');
  }
}
