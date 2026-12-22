// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { MAX_RECENT_TRANSFERS, useTransfers } from '../transfers';

afterEach(cleanup);

function streamingResponse(headers: Record<string, string> = {}) {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
    },
  });
  return { res: new Response(body, { headers }), controller };
}

describe('useTransfers', () => {
  it('reports progress against X-Share-Size and moves finished files to recent', async () => {
    vi.useFakeTimers();
    try {
      const { result } = renderHook(() => useTransfers());
      const { res, controller } = streamingResponse({ 'X-Share-Size': '6' });
      let resolveFetch!: (r: Response) => void;
      let done!: Promise<Uint8Array>;
      act(() => {
        done = result.current.track('models.pck:a.ski', () => new Promise((r) => (resolveFetch = r)));
      });
      expect(result.current.state.active).toMatchObject([{ label: 'models.pck:a.ski', size: null, received: 0 }]);

      await act(async () => resolveFetch(res));
      await act(async () => controller.enqueue(new Uint8Array([1, 2, 3, 4])));
      await act(() => vi.advanceTimersByTimeAsync(100));
      expect(result.current.state.active[0]).toMatchObject({ size: 6, received: 4 });
      expect(result.current.state.totalBytes).toBe(4);

      await act(async () => {
        controller.enqueue(new Uint8Array([5, 6]));
        controller.close();
      });
      expect(Array.from(await done)).toEqual([1, 2, 3, 4, 5, 6]);
      expect(result.current.state).toMatchObject({ active: [], totalFiles: 1, totalBytes: 6 });
      expect(result.current.state.recent).toMatchObject([{ label: 'models.pck:a.ski', received: 6 }]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the size unknown without X-Share-Size (older relays)', async () => {
    const { result } = renderHook(() => useTransfers());
    await act(() => result.current.track('p:a', async () => new Response(new Uint8Array([1]))));
    expect(result.current.state.recent[0]).toMatchObject({ size: null, received: 1 });
  });

  it('lists failures in recent but drops aborted downloads', async () => {
    const { result } = renderHook(() => useTransfers());
    await act(() =>
      expect(
        result.current.track('p:missing', async () => {
          throw new Error('File not found');
        }),
      ).rejects.toThrow('File not found'),
    );
    await act(() =>
      expect(
        result.current.track('p:cancelled', async () => {
          throw new DOMException('aborted', 'AbortError');
        }),
      ).rejects.toThrow('aborted'),
    );
    expect(result.current.state.active).toEqual([]);
    expect(result.current.state.recent).toMatchObject([{ label: 'p:missing', error: 'File not found' }]);
    expect(result.current.state.totalFiles).toBe(0);
  });

  it(`keeps the ${MAX_RECENT_TRANSFERS} newest finished downloads`, async () => {
    const { result } = renderHook(() => useTransfers());
    for (let i = 0; i < MAX_RECENT_TRANSFERS + 3; i++) {
      await act(() => result.current.track(`p:${i}`, async () => new Response('x')));
    }
    const recent = result.current.state.recent;
    expect(recent).toHaveLength(MAX_RECENT_TRANSFERS);
    expect(recent[0].label).toBe(`p:${MAX_RECENT_TRANSFERS + 2}`);
    expect(result.current.state.totalFiles).toBe(MAX_RECENT_TRANSFERS + 3);
  });

  it('counts bytes already received by downloads that later fail', async () => {
    const { result } = renderHook(() => useTransfers());
    const { res, controller } = streamingResponse();
    let done!: Promise<Uint8Array>;
    act(() => {
      done = result.current.track('p:a', async () => res);
    });
    await act(async () => controller.enqueue(new Uint8Array([1, 2, 3])));
    await act(async () => {
      controller.error(new Error('Stream interrupted'));
      await expect(done).rejects.toThrow('Stream interrupted');
    });
    expect(result.current.state.totalBytes).toBe(3);
    expect(result.current.state.totalFiles).toBe(0);
    expect(result.current.state.recent[0]).toMatchObject({ received: 3, error: 'Stream interrupted' });
  });
});
