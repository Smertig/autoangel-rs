import type { WebMCP } from '@w3c/webmcp-polyfill';

/** An MCP tool result, which the relay passes to the agent as is; other values arrive as JSON text. */
export interface ToolResult {
  content: Array<
    | { type: 'text'; text: string }
    | { type: 'image'; data: string; mimeType: string }
  >;
  isError?: boolean;
}

export type AgentTool = WebMCP.ModelContextTool;

/** Agents are told to run the same version in `public/llms.txt`. */
export const RELAY_PACKAGE = '@mcp-b/webmcp-local-relay@7.1.2';
/**
 * A page that finds the relay, which the agent runs on this computer, and passes calls between it
 * and the tools of the parent page.
 */
const RELAY_WIDGET_URL = `https://cdn.jsdelivr.net/npm/${RELAY_PACKAGE}/dist/browser/widget.html`;

/** A relay connected to the page, which runs as long as its agent does. */
export interface ConnectedRelay {
  /** The relay's `--label`, which names the agent. */
  label?: string;
}

/** Left alone, the widget looks for a relay again only after two minutes, while agents start at any time. */
const SEARCH_INTERVAL_MS = 5000;

const SOCKET_EVENT = 'agent-relay-socket';
/** The widget does not tell the page about its connection, so its sockets are passed to the frame element. */
const SHARE_SOCKETS = `window.WebSocket = class extends WebSocket {
  constructor(...args) {
    super(...args);
    frameElement.dispatchEvent(new CustomEvent('${SOCKET_EVENT}', { detail: this }));
  }
};`;

interface RelayMessage {
  type?: string;
  service?: string;
  label?: string;
}

/** The widget tries several ports, so other programs may answer too, with anything. */
function parseMessage(data: unknown): RelayMessage | null {
  try {
    return JSON.parse(String(data)) as RelayMessage | null;
  } catch {
    return null;
  }
}

function watchSocket(socket: WebSocket, onChange: (relay: ConnectedRelay | null) => void): void {
  let relay: ConnectedRelay | null = null;
  let accepted = false;
  socket.addEventListener('message', ({ data }) => {
    if (accepted) return;
    const message = parseMessage(data);
    if (message?.type === 'server-hello' && message.service === 'webmcp-local-relay') {
      relay = { label: message.label };
    } else if (message?.type === 'hello/accepted' && relay) {
      accepted = true;
      onChange(relay);
    }
  });
  socket.addEventListener('close', () => {
    if (accepted) onChange(null);
  });
}

/** WebMCP hides messages of thrown errors from the agent, so they are returned as results. */
function reportErrors(tool: AgentTool): AgentTool {
  return {
    ...tool,
    async execute(input, options) {
      try {
        return await tool.execute(input, options);
      } catch (e) {
        const text = e instanceof Error ? e.message : String(e);
        return { content: [{ type: 'text', text }], isError: true } satisfies ToolResult;
      }
    },
  };
}

/**
 * Adds the relay's widget to the page. Its own `embed.js` does the same, but tells neither when it
 * fails nor when it is done, so access could not be turned off reliably.
 */
async function addRelayFrame(
  signal: AbortSignal,
  onRelayChange: (relay: ConnectedRelay | null) => void,
): Promise<void> {
  const response = await fetch(RELAY_WIDGET_URL, { signal });
  if (!response.ok) throw new Error(`Failed to load the agent relay: HTTP ${response.status}`);
  const html = await response.text();
  signal.throwIfAborted();

  const config = JSON.stringify({
    hostOrigin: location.origin,
    // Without the hash, which may hold a share code.
    hostUrl: location.origin + location.pathname,
    hostTitle: document.title,
  });
  const frame = document.createElement('iframe');
  frame.hidden = true;
  frame.title = 'Agent relay';
  frame.allow = 'loopback-network; local-network; local-network-access';
  // Searches of the widget may overlap and connect twice.
  let connections = 0;
  frame.addEventListener(SOCKET_EVENT, (event) => {
    watchSocket((event as CustomEvent<WebSocket>).detail, (relay) => {
      if (signal.aborted) return;
      connections += relay ? 1 : -1;
      if (relay || connections === 0) onRelayChange(relay);
    });
  });
  // Such a frame has the origin of the page, so it can reach the page's tools.
  const setup = `<script>window.__WEBMCP_RELAY_CONFIG = ${config}; ${SHARE_SOCKETS}</script>`;
  frame.srcdoc = html.replace('</head>', () => `${setup}</head>`);
  document.body.append(frame);
  const search = setInterval(() => {
    if (connections === 0) frame.contentWindow?.postMessage({ type: 'webmcp.connect' }, location.origin);
  }, SEARCH_INTERVAL_MS);
  signal.addEventListener('abort', () => {
    clearInterval(search);
    frame.remove();
  }, { once: true });
}

/** Lets agents on this computer call `tools` until `signal` is aborted. */
export async function connectAgent(
  tools: AgentTool[],
  signal: AbortSignal,
  onRelayChange: (relay: ConnectedRelay | null) => void,
): Promise<void> {
  if (!document.modelContext) await import('@w3c/webmcp-polyfill/auto');
  const context = document.modelContext;
  if (!context) throw new Error('Agents can only connect to pages opened over HTTPS or from localhost');
  signal.throwIfAborted();
  await Promise.all(tools.map((tool) => context.registerTool(reportErrors(tool), { signal })));
  await addRelayFrame(signal, onRelayChange);
}
