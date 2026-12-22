/** Guest-side tracking of file downloads through the share relay. */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface Transfer {
  id: number;
  /** `pkg.pck:path` */
  label: string;
  /** Total bytes, once the response arrives with a size; `null` while unknown. */
  size: number | null;
  received: number;
  startedAt: number;
  finishedAt?: number;
  error?: string;
}

export interface TransferState {
  /** Running downloads, oldest first. */
  active: Transfer[];
  /** Finished downloads, newest first, at most {@link MAX_RECENT_TRANSFERS}. */
  recent: Transfer[];
  /** Downloads finished successfully this session. */
  totalFiles: number;
  /** Bytes received this session, including running, failed and cancelled downloads. */
  totalBytes: number;
}

export const MAX_RECENT_TRANSFERS = 20;
const PROGRESS_FLUSH_MS = 100;

const EMPTY: TransferState = { active: [], recent: [], totalFiles: 0, totalBytes: 0 };

function isAbort(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError';
}

/** Header the share relay sets to the host reply's length; absent with older relays. */
function responseSize(res: Response): number | null {
  const raw = res.headers.get('X-Share-Size');
  if (raw === null || !/^\d+$/.test(raw)) return null;
  return Number(raw);
}

async function readBody(res: Response, onChunk: (received: number) => void): Promise<Uint8Array> {
  if (!res.body) return new Uint8Array(await res.arrayBuffer());
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.byteLength;
    onChunk(received);
  }
  const out = new Uint8Array(received);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

export interface TransferTracker {
  state: TransferState;
  /** Run `request`, reading its body with progress reported under `label`. */
  track: (label: string, request: () => Promise<Response>) => Promise<Uint8Array>;
}

export function useTransfers(): TransferTracker {
  const [state, setState] = useState<TransferState>(EMPTY);

  const store = useRef({
    nextId: 1,
    active: new Map<number, Transfer>(),
    recent: [] as Transfer[],
    totalFiles: 0,
    finishedBytes: 0,
    timer: null as ReturnType<typeof setTimeout> | null,
  }).current;

  const flush = useCallback(() => {
    if (store.timer !== null) clearTimeout(store.timer);
    store.timer = null;
    // Copies: running transfers are mutated in place as bytes arrive.
    const active = [...store.active.values()].map((t) => ({ ...t }));
    setState({
      active,
      recent: store.recent,
      totalFiles: store.totalFiles,
      totalBytes: store.finishedBytes + active.reduce((n, t) => n + t.received, 0),
    });
  }, [store]);

  // Progress is frequent, so it is batched; starts and finishes show at once.
  const scheduleFlush = useCallback(() => {
    if (store.timer === null) store.timer = setTimeout(flush, PROGRESS_FLUSH_MS);
  }, [store, flush]);

  useEffect(
    () => () => {
      if (store.timer !== null) clearTimeout(store.timer);
    },
    [store],
  );

  const track = useCallback(
    async (label: string, request: () => Promise<Response>): Promise<Uint8Array> => {
      const t: Transfer = {
        id: store.nextId++,
        label,
        size: null,
        received: 0,
        startedAt: Date.now(),
      };
      store.active.set(t.id, t);
      flush();

      const finish = (patch: Partial<Transfer>) => {
        store.active.delete(t.id);
        store.finishedBytes += t.received;
        if (patch.error === undefined) store.totalFiles++;
        const done = { ...t, ...patch, finishedAt: Date.now() };
        store.recent = [done, ...store.recent].slice(0, MAX_RECENT_TRANSFERS);
        flush();
      };

      try {
        const res = await request();
        t.size = responseSize(res);
        scheduleFlush();
        const data = await readBody(res, (received) => {
          t.received = received;
          scheduleFlush();
        });
        t.received = data.byteLength;
        finish({});
        return data;
      } catch (err) {
        if (isAbort(err)) {
          // Cancelled by the viewer (e.g. selection changed), not a failure worth listing.
          store.active.delete(t.id);
          store.finishedBytes += t.received;
          flush();
        } else {
          finish({ error: err instanceof Error ? err.message : String(err) });
        }
        throw err;
      }
    },
    [store, flush, scheduleFlush],
  );

  return useMemo(() => ({ state, track }), [state, track]);
}
