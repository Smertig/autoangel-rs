import { describe, expect, it, vi } from 'vitest';
import { BlockStreamer } from '../block-streamer';

const settle = () => new Promise((resolve) => setTimeout(resolve));

function setup(load: (row: number, col: number) => Promise<string>, radius = 10, concurrency = 100) {
  const visible = new Set<string>();
  const dispose = vi.fn((block: string) => void visible.delete(block));
  const onError = vi.fn();
  const streamer = new BlockStreamer<string>({
    grid: { rows: 10, cols: 10, blockSize: 10 },
    radius,
    concurrency,
    load,
    show: (block) => visible.add(block),
    dispose,
    onError,
  });
  return { streamer, visible, dispose, onError };
}

describe('BlockStreamer', () => {
  it('puts row 0 at the maximum Z and column 0 at the minimum X', async () => {
    const { streamer, visible } = setup(async (r, c) => `${r}:${c}`, 1);
    streamer.moveTo(-45, 45);
    await settle();
    expect([...visible]).toEqual(['0:0']);
    streamer.moveTo(45, 35);
    await settle();
    expect([...visible]).toEqual(['1:9']);
  });

  it('loads the nearest block first and respects the concurrency', async () => {
    let running = 0;
    let peak = 0;
    const order: string[] = [];
    const { streamer, visible } = setup(async (r, c) => {
      order.push(`${r}:${c}`);
      peak = Math.max(peak, ++running);
      await settle();
      running--;
      return `${r}:${c}`;
    }, 10, 2);
    streamer.moveTo(5, -5);
    await vi.waitFor(() => expect(visible.size).toBe(5));
    expect(order[0]).toBe('5:5');
    expect(peak).toBe(2);
    expect(streamer.pending).toBe(0);
  });

  it('disposes a block that finishes loading after the view has left', async () => {
    const finish: Array<() => void> = [];
    const { streamer, visible, dispose } = setup(
      (r, c) => new Promise((resolve) => finish.push(() => resolve(`${r}:${c}`))),
      1,
    );
    streamer.moveTo(-45, 45);
    streamer.moveTo(45, -45);
    finish.forEach((f) => f());
    await settle();
    expect(dispose).toHaveBeenCalledExactlyOnceWith('0:0');
    expect([...visible]).toEqual(['9:9']);
  });

  it('keeps a block wanted again while it was still loading', async () => {
    const load = vi.fn(async (r: number, c: number) => `${r}:${c}`);
    const { streamer, visible, dispose } = setup(load, 1);
    streamer.moveTo(-45, 45);
    streamer.moveTo(500, 500);
    streamer.moveTo(-45, 45);
    await settle();
    expect(load).toHaveBeenCalledOnce();
    expect([...visible]).toEqual(['0:0']);
    expect(dispose).not.toHaveBeenCalled();
  });

  it('reports a failed block once until the view returns to it', async () => {
    const { streamer, onError } = setup(async () => { throw new Error('broken'); }, 1);
    streamer.moveTo(-45, 45);
    await settle();
    streamer.moveTo(-45, 45);
    await settle();
    expect(onError).toHaveBeenCalledOnce();

    streamer.moveTo(500, 500);
    streamer.moveTo(-45, 45);
    await settle();
    expect(onError).toHaveBeenCalledTimes(2);
  });
});
