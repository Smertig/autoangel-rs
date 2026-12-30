import { expect, it, vi } from 'vitest';
import type { CallWorker } from '../App';
import { drawnPreviews } from '../previews';

it('takes a preview for cheap only while it is loading or loaded', async () => {
  let fail!: (error: Error) => void;
  const call = vi.fn(() => new Promise((_, reject) => { fail = reject; }));
  const previews = drawnPreviews(new Map([['a1', new Map()]]), call as unknown as CallWorker);
  expect(previews.isCheap('a1')).toBe(false);
  const loading = previews.load('a1', 'light');
  expect(previews.isCheap('a1')).toBe(true);
  fail(new Error('Broken'));
  await expect(loading).rejects.toThrow('Broken');
  expect(previews.isCheap('a1')).toBe(false);
});
