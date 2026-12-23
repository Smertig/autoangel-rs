// In-test stand-in for `demos/relay-worker`, built on Playwright request and
// WebSocket routing. It speaks the same protocol (see worker.js) so a host page
// and a guest page in one browser context can share archives without a real relay.
//
// Differences from the Worker, kept deliberately small:
// - Routed responses cannot stream, so a guest file reply arrives in one piece,
//   except for paths given to `streamHalf`. Those and the SSE streams are
//   redirected to a local HTTP server; it sends half the body and the rest on
//   `finishStreams`.
import { createServer, type Server, type ServerResponse } from 'http';
import type { AddressInfo } from 'net';
import type { BrowserContext, Route, WebSocketRoute } from '@playwright/test';

/** Same-origin relay URL; the demo's Vite server never serves `/room/...` itself. */
export const MOCK_RELAY_URL = 'http://localhost:9854';

export class MockRelay {
  private host: WebSocketRoute | null = null;
  private nextReqId = 1;
  /** Guest requests forwarded to the host, by request id. */
  private pending = new Map<string, { route: Route; path: string }>();
  /** Event stream requests kept waiting (see {@link holdEvents}); `null` while not holding. */
  private heldEvents: Array<() => void> | null = null;
  /** Guest requests not yet forwarded (see {@link holdFiles}). */
  private held: Array<() => void> = [];
  private holdPattern: RegExp | null = null;
  /** Open event streams with the guest each belongs to. */
  private streams = new Map<ServerResponse, { id: string; name: string }>();
  private halfPattern: RegExp | null = null;
  /** Started once on first use; concurrent replies share the same start. */
  private streamServer: Promise<Server> | null = null;
  private halfBodies = new Map<string, { body: Buffer; headers: Record<string, string> }>();
  private finishHalf: Array<() => void> = [];

  static async install(context: BrowserContext): Promise<MockRelay> {
    const relay = new MockRelay();
    await context.routeWebSocket(/\/room\/[^/]+\/host$/, (ws) => relay.onHost(ws));
    await context.route(/\/room\/[^/]+\/(r\/[^/?]+|reply\/[^/?]+|events)(\?.*)?$/, (route) =>
      relay.onHttp(route),
    );
    return relay;
  }

  /** Keep event streams from opening until {@link releaseEvents}. */
  holdEvents(): void {
    this.heldEvents = [];
  }

  releaseEvents(): void {
    const held = this.heldEvents ?? [];
    this.heldEvents = null;
    for (const open of held) open();
  }

  /**
   * Keep guest requests for matching file paths waiting until {@link releaseFiles}.
   * Requests without a path match by operation, e.g. `manifest` or `file-list:<pkgId>`.
   */
  holdFiles(pattern: RegExp): void {
    this.holdPattern = pattern;
  }

  releaseFiles(): void {
    this.holdPattern = null;
    const held = this.held;
    this.held = [];
    for (const forward of held) forward();
  }

  /** Send only the first half of matching replies (as in {@link holdFiles}) until {@link finishStreams}. */
  streamHalf(pattern: RegExp): void {
    this.halfPattern = pattern;
  }

  finishStreams(): void {
    this.halfPattern = null;
    const finish = this.finishHalf;
    this.finishHalf = [];
    for (const f of finish) f();
  }

  async close(): Promise<void> {
    this.finishStreams();
    const starting = this.streamServer;
    this.streamServer = null;
    if (!starting) return;
    const server = await starting;
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }

  private async streamServerUrl(): Promise<string> {
    this.streamServer ??= new Promise<Server>((resolve) => {
      const server = createServer((req, res) => {
        if (req.url?.startsWith('/events/')) {
          const { pathname, searchParams } = new URL(req.url, 'http://localhost');
          this.openEvents(res, {
            id: pathname.slice('/events/'.length),
            name: searchParams.get('n') ?? '',
          });
          return;
        }
        const entry = this.halfBodies.get(req.url ?? '');
        if (!entry) {
          res.writeHead(404).end();
          return;
        }
        this.halfBodies.delete(req.url ?? '');
        const half = Math.floor(entry.body.length / 2);
        res.writeHead(200, entry.headers);
        res.write(entry.body.subarray(0, half));
        this.finishHalf.push(() => res.end(entry.body.subarray(half)));
      });
      server.listen(0, '127.0.0.1', () => resolve(server));
    });
    const server = await this.streamServer;
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }

  private openEvents(res: ServerResponse, guest: { id: string; name: string }): void {
    this.streams.set(res, guest);
    this.sendGuests();
    res.on('close', () => {
      this.streams.delete(res);
      this.sendGuests();
    });
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    res.write(': ok\n\n');
  }

  private onHost(ws: WebSocketRoute): void {
    this.host = ws;
    ws.send(JSON.stringify({ t: 'ready', hostToken: 'mock-token' }));
    this.sendGuests();
    ws.onMessage((raw) => {
      const msg = JSON.parse(String(raw)) as { t?: string };
      if (msg.t === 'manifest_changed') this.emit('manifest');
    });
    ws.onClose(() => {
      if (this.host !== ws) return;
      this.host = null;
      this.emit('host_offline');
    });
  }

  private sendGuests(): void {
    const guests = [...this.streams.values()];
    const ids = [...new Set(guests.map((g) => g.id))];
    const names = Object.fromEntries(guests.filter((g) => g.name).map((g) => [g.id, g.name]));
    this.host?.send(JSON.stringify({ t: 'guests', ids, names }));
  }

  private emit(event: 'manifest' | 'host_offline'): void {
    for (const res of this.streams.keys()) res.write(`event: ${event}\ndata: {}\n\n`);
  }

  private async onHttp(route: Route): Promise<void> {
    const url = new URL(route.request().url());
    const sub = url.pathname.replace(/^\/room\/[^/]+\//, '');

    if (sub === 'events') {
      if (!this.host) return route.fulfill({ status: 410, headers: { 'X-Share-Error': 'Host is offline' } });
      if (this.heldEvents) await new Promise<void>((open) => this.heldEvents!.push(open));
      const guest = url.searchParams.get('g') ?? 'anon';
      const name = encodeURIComponent(url.searchParams.get('n') ?? '');
      return route.continue({ url: `${await this.streamServerUrl()}/events/${guest}?n=${name}` });
    }

    if (sub.startsWith('r/')) {
      const host = this.host;
      if (!host) return route.fulfill({ status: 410, headers: { 'X-Share-Error': 'Host is offline' } });
      const op = sub.slice(2);
      const query = Object.fromEntries(url.searchParams.entries());
      const path = query.path ?? (query.pkgId ? `${op}:${query.pkgId}` : op);
      const forward = () => {
        const id = String(this.nextReqId++);
        this.pending.set(id, { route, path });
        host.send(JSON.stringify({ t: 'req', id, op, query }));
      };
      if (this.holdPattern?.test(path)) this.held.push(forward);
      else forward();
      return;
    }

    if (sub.startsWith('reply/')) {
      const id = sub.slice('reply/'.length);
      const guest = this.pending.get(id);
      this.pending.delete(id);
      const req = route.request();
      const body = req.postDataBuffer() ?? Buffer.alloc(0);
      if (guest) {
        const headers: Record<string, string> = { 'X-Share-Size': String(body.length) };
        const contentType = await req.headerValue('content-type');
        if (contentType) headers['Content-Type'] = contentType;
        const error = await req.headerValue('x-share-error');
        if (error) headers['X-Share-Error'] = error;
        const status = Number((await req.headerValue('x-share-status')) ?? 200);
        if (status === 200 && this.halfPattern?.test(guest.path)) {
          const key = `/half/${id}`;
          this.halfBodies.set(key, { body, headers });
          await guest.route.continue({ url: (await this.streamServerUrl()) + key }).catch(() => {});
        } else {
          await guest.route.fulfill({ status, headers, body }).catch(() => {});
        }
      }
      return route.fulfill({ status: guest ? 200 : 404, body: 'ok' });
    }

    return route.fallback();
  }
}
