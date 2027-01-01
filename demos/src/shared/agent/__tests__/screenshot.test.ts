// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { captureWhenLoaded } from '../screenshot';

const IMAGE = { type: 'image', data: 'AAAA', mimeType: 'image/webp' };
let preview: HTMLElement;

function addCanvas() {
  const canvas = document.createElement('canvas');
  Object.defineProperties(canvas, { clientWidth: { value: 100 }, clientHeight: { value: 50 } });
  preview.append(canvas);
}

/** Starts a capture and records its result when it is there. */
function capture(getIdleTime: () => number, settleMs = 300) {
  const done = vi.fn();
  void captureWhenLoaded(() => preview, getIdleTime, settleMs).then(done);
  return done;
}

beforeEach(() => {
  vi.useFakeTimers();
  preview = document.createElement('div');
  Object.defineProperty(document, 'hidden', { value: false, configurable: true });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/webp;base64,AAAA');
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('gives a file opened just now time to start loading', async () => {
  addCanvas();
  const done = capture(() => 60_000);
  await vi.advanceTimersByTimeAsync(250);
  expect(done).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(100);
  expect(done).toHaveBeenCalledWith({ content: [IMAGE] });
});

it('waits for the canvas and for the end of reading', async () => {
  let idle = 60_000;
  const done = capture(() => idle);
  await vi.advanceTimersByTimeAsync(1000);
  addCanvas();
  idle = 0;
  await vi.advanceTimersByTimeAsync(1000);
  expect(done).not.toHaveBeenCalled();
  idle = 301;
  await vi.advanceTimersByTimeAsync(50);
  expect(done).toHaveBeenCalledWith({ content: [IMAGE] });
});

it('waits for a running read even without a settle time', async () => {
  addCanvas();
  const done = capture(() => 0, 0);
  await vi.advanceTimersByTimeAsync(1000);
  expect(done).not.toHaveBeenCalled();
});

it('takes the picture of an endless loading anyway and says so', async () => {
  addCanvas();
  const done = capture(() => 0);
  await vi.advanceTimersByTimeAsync(30_050);
  expect(done).toHaveBeenCalledWith({
    content: [IMAGE, { type: 'text', text: expect.stringContaining('still loading') }],
  });
});
