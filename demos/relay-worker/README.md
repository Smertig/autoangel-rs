# autoangel-relay

Minimal Cloudflare Worker + Durable Object bridging standard HTTP guest requests
to a browser host tab over one WebSocket. Works behind VPNs, mobile networks, and
strict firewalls with **no credit card**, **no secrets**, **no SQLite storage
writes**, and **no custom chunking or binary protocol**.

- **Guest:** `GET /room/:code/r/:op?...` (streamed response) and
  `GET /room/:code/events?g=<tab id>&n=<name>` (SSE for manifest updates). The
  host gets `{"t":"guests","ids":[...],"names":{...}}` with the tab ids of open
  event streams when it connects and whenever that set changes. `names` maps ids
  to the optional names guests gave themselves; nothing verifies them.
- **Host:** `GET /room/:code/host` (WebSocket control channel) and
  `POST /room/:code/reply/:id` (streamed response body, authenticated by the
  per-connection `X-Host-Token` issued in `ready`). The reply's `Content-Length`
  is passed to the guest as `X-Share-Size`, since the streamed response loses it.
- **Free tier limits (Workers Free account):** 100,000 requests/day (resets at
  00:00 UTC). Each file read uses 2 HTTP requests (guest `GET` + host `POST`).
  Incoming `POST` bodies are limited to 100 MB on Cloudflare Free.
- **CORS / Origin:** restricted to `https://smertig.github.io` by default
  (override via comma-separated `ALLOWED_ORIGINS` env var). Note that `Origin`
  only deters cross-origin browser hotlinking — non-browser clients can forge it.

## Deploy via GitHub Actions

1. Add a repository secret `CLOUDFLARE_API_TOKEN` (**Edit Cloudflare Workers**
   template, scoped to your account; Zone policy is not needed for `workers.dev`).
2. Pushing changes under `demos/relay-worker/**` (or manually running the
   **Deploy Relay Worker** workflow) runs `wrangler deploy` and prints
   `https://autoangel-relay.<subdomain>.workers.dev` in the workflow log.
3. Add that URL as a repository **Variable** named `RELAY_URL` (**Settings →
   Secrets and variables → Actions → Variables**).
4. Re-run **Update Documentation** (`workflow_dispatch`) so the GitHub Pages
   build picks up `VITE_RELAY_URL` (the docs workflow does not re-run
   automatically when `RELAY_URL` changes).

## Manual deploy / local dev

```bash
cd demos/relay-worker
CLOUDFLARE_API_TOKEN=<token> npx wrangler deploy
```

For local demo builds, set `VITE_RELAY_URL=https://autoangel-relay.<subdomain>.workers.dev`.
