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

/**
 * A page that finds the relay, which the agent runs on this computer, and passes calls between it
 * and the tools of the parent page. Keep the version in step with the command in `demos/README.md`.
 */
const RELAY_WIDGET_URL = 'https://cdn.jsdelivr.net/npm/@mcp-b/webmcp-local-relay@7.1.2/dist/browser/widget.html';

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
async function addRelayFrame(signal: AbortSignal): Promise<void> {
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
  // Such a frame has the origin of the page, so it can reach the page's tools.
  frame.srcdoc = html.replace('</head>', () => `<script>window.__WEBMCP_RELAY_CONFIG=${config}</script></head>`);
  document.body.append(frame);
  signal.addEventListener('abort', () => frame.remove(), { once: true });
}

/** Lets agents on this computer call `tools` until `signal` is aborted. */
export async function connectAgent(tools: AgentTool[], signal: AbortSignal): Promise<void> {
  if (!document.modelContext) await import('@w3c/webmcp-polyfill/auto');
  const context = document.modelContext;
  if (!context) throw new Error('Agents can only connect to pages opened over HTTPS or from localhost');
  signal.throwIfAborted();
  await Promise.all(tools.map((tool) => context.registerTool(reportErrors(tool), { signal })));
  await addRelayFrame(signal);
}
