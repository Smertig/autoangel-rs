// In-test stand-in for `demos/relay-worker`, built on Playwright request and
// WebSocket routing. It speaks the same protocol (see worker.js) so a host page
// and a guest page in one browser context can share archives without a real relay.
//
// Differences from the Worker, kept deliberately small:
// - Routed responses cannot stream, so a guest file reply arrives in one piece,
//   except for paths given to `streamHalf`, which are redirected to a local
//   HTTP server that sends half the body and the rest on `finishStreams`.
//   The SSE stream is a long poll: it is held until an event is due, then
//   answered with that event and `retry: 100` so EventSource reconnects at once.
// - A guest counts as connected from its first event stream until a held stream
//   of it is aborted by the browser (the guest left or closed the tab), so
//   long-poll reconnects do not flap presence.
import { createServer, type Server } from 'http';
import type { AddressInfo } from 'net';
import type { BrowserContext, Route, WebSocketRoute } from '@playwright/test';

/** Same-origin relay URL; the demo's Vite server never serves `/room/...` itself. */
export const MOCK_RELAY_URL = 'http://localhost:9854';

interface HeldEvents {
  route: Route;
}

export class MockRelay {
  private host: WebSocketRoute | null = null;
  private nextReqId = 1;
  /** Guest requests forwarded to the host, by request id. */
  private pending = new Map<string, { route: Route; path: string }>();
  /** Guest file requests not yet forwarded (see {@link holdFiles}). */
  private held: Array<() => void> = [];
  private holdPattern: RegExp | null = null;
  private streams: HeldEvents[] = [];
  private guests = new Set<string>();
  private halfPattern: RegExp | null = null;
  /** Started once on first use; concurrent replies share the same start. */
  private halfServer: Promise<Server> | null = null;
  private halfBodies = new Map<string, { body: Buffer; headers: Record<string, string> }>();
  private finishHalf: Array<() => void> = [];

  static async install(context: BrowserContext): Promise<MockRelay> {
    const relay = new MockRelay();
    await context.routeWebSocket(/\/room\/[^/]+\/host$/, (ws) => relay.onHost(ws));
    await context.route(/\/room\/[^/]+\/(r\/[^/?]+|reply\/[^/?]+|events)(\?.*)?$/, (route) =>
      relay.onHttp(route),
    );
    // The Worker drops a guest when its event stream aborts; mirror that.
    context.on('requestfailed', (req) => {
      const url = new URL(req.url());
      if (!/^\/room\/[^/]+\/events$/.test(url.pathname)) return;
      const guest = url.searchParams.get('g');
      if (guest) relay.disconnectGuest(guest);
    });
    return relay;
  }

  /** Keep guest requests for matching file paths waiting until {@link releaseFiles}. */
  holdFiles(pattern: RegExp): void {
    this.holdPattern = pattern;
  }

  releaseFiles(): void {
    this.holdPattern = null;
    const held = this.held;
    this.held = [];
    for (const forward of held) forward();
  }

  /** Send only the first half of matching file replies until {@link finishStreams}. */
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
    const starting = this.halfServer;
    this.halfServer = null;
    if (!starting) return;
    const server = await starting;
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }

  private async halfServerUrl(): Promise<string> {
    this.halfServer ??= new Promise<Server>((resolve) => {
      const server = createServer((req, res) => {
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
    const server = await this.halfServer;
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }

  private disconnectGuest(id: string): void {
    if (this.guests.delete(id)) this.sendGuests();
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
    this.host?.send(JSON.stringify({ t: 'guests', ids: [...this.guests] }));
  }

  private emit(event: 'manifest' | 'host_offline'): void {
    const streams = this.streams;
    this.streams = [];
    for (const { route } of streams) {
      void route
        .fulfill({
          status: 200,
          headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' },
          body: `retry: 100\n: ok\n\nevent: ${event}\ndata: {}\n\n`,
        })
        .catch(() => {});
    }
  }

  private async onHttp(route: Route): Promise<void> {
    const url = new URL(route.request().url());
    const sub = url.pathname.replace(/^\/room\/[^/]+\//, '');

    if (sub === 'events') {
      if (!this.host) return route.fulfill({ status: 410, headers: { 'X-Share-Error': 'Host is offline' } });
      const guest = url.searchParams.get('g');
      if (guest && !this.guests.has(guest)) {
        this.guests.add(guest);
        this.sendGuests();
      }
      this.streams.push({ route });
      return;
    }

    if (sub.startsWith('r/')) {
      const host = this.host;
      if (!host) return route.fulfill({ status: 410, headers: { 'X-Share-Error': 'Host is offline' } });
      const op = sub.slice(2);
      const query = Object.fromEntries(url.searchParams.entries());
      const forward = () => {
        const id = String(this.nextReqId++);
        this.pending.set(id, { route, path: query.path ?? '' });
        host.send(JSON.stringify({ t: 'req', id, op, query }));
      };
      if (op === 'file' && this.holdPattern?.test(query.path ?? '')) this.held.push(forward);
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
          await guest.route.continue({ url: (await this.halfServerUrl()) + key }).catch(() => {});
        } else {
          await guest.route.fulfill({ status, headers, body }).catch(() => {});
        }
      }
      return route.fulfill({ status: guest ? 200 : 404, body: 'ok' });
    }

    return route.fallback();
  }
}
