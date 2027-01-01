import type { ToolResult } from './connect';

/** Longest side of a screenshot: larger ones only take up the agent's context. */
const MAX_SIZE = 1280;

/** Takes a picture of the largest canvas visible inside `root`. */
export function captureCanvas(root: HTMLElement | null): ToolResult {
  if (document.hidden) {
    throw new Error('The tab is hidden, so the browser does not draw it. Ask the user to bring it to the front.');
  }
  const area = (canvas: HTMLCanvasElement) => canvas.clientWidth * canvas.clientHeight;
  const [source] = [...(root?.querySelectorAll('canvas') ?? [])]
    .filter((canvas) => area(canvas) > 0)
    .sort((a, b) => area(b) - area(a));
  if (!source) throw new Error('No model, effect or image is shown. It may still be loading.');

  const scale = Math.min(1, MAX_SIZE / Math.max(source.width, source.height));
  const copy = document.createElement('canvas');
  copy.width = Math.max(1, Math.round(source.width * scale));
  copy.height = Math.max(1, Math.round(source.height * scale));
  copy.getContext('2d')!.drawImage(source, 0, 0, copy.width, copy.height);
  const [header, data] = copy.toDataURL('image/webp', 0.9).split(',');
  return { content: [{ type: 'image', data, mimeType: header.slice('data:'.length, header.indexOf(';')) }] };
}
