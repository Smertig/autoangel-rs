import type { ToolResult } from './connect';

/** Longest side of a screenshot: larger ones only take up the agent's context. */
const MAX_SIZE = 1280;

/** The largest canvas visible inside `root`. */
function findCanvas(root: HTMLElement | null): HTMLCanvasElement | undefined {
  const area = (canvas: HTMLCanvasElement) => canvas.clientWidth * canvas.clientHeight;
  return [...(root?.querySelectorAll('canvas') ?? [])]
    .filter((canvas) => area(canvas) > 0)
    .sort((a, b) => area(b) - area(a))[0];
}

const MAX_WAIT_MS = 30_000;

/**
 * Takes a picture of the largest canvas visible inside the preview, once there is one and nothing has
 * been loaded for `settleMs`. After half a minute, takes it anyway and says so.
 */
export async function captureWhenLoaded(
  getPreview: () => HTMLElement | null,
  getIdleTime: () => number,
  settleMs: number,
): Promise<ToolResult> {
  // The viewer of a file opened just now may not have started to load it, so older silence does not count.
  const start = performance.now();
  for (;;) {
    const elapsed = performance.now() - start;
    const loaded = findCanvas(getPreview()) && Math.min(elapsed, getIdleTime()) > settleMs;
    if (loaded || document.hidden) return captureCanvas(getPreview());
    if (elapsed >= MAX_WAIT_MS) {
      const { content } = captureCanvas(getPreview());
      return { content: [...content, { type: 'text', text: 'Something is still loading, so the picture may be incomplete.' }] };
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

function captureCanvas(root: HTMLElement | null): ToolResult {
  if (document.hidden) {
    throw new Error('The tab is hidden, so the browser does not draw it. Ask the user to bring it to the front.');
  }
  const source = findCanvas(root);
  if (!source) throw new Error('There is nothing to take a picture of. It may still be loading.');

  const scale = Math.min(1, MAX_SIZE / Math.max(source.width, source.height));
  const copy = document.createElement('canvas');
  copy.width = Math.max(1, Math.round(source.width * scale));
  copy.height = Math.max(1, Math.round(source.height * scale));
  copy.getContext('2d')!.drawImage(source, 0, 0, copy.width, copy.height);
  const [header, data] = copy.toDataURL('image/webp', 0.9).split(',');
  return { content: [{ type: 'image', data, mimeType: header.slice('data:'.length, header.indexOf(';')) }] };
}
