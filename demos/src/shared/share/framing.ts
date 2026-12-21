/** Binary frame encoding and chunked JSON/byte transfer helpers. */

import { Gunzip, gzipSync } from 'fflate';
import type { PeerConnection } from './transport';

export type JsonEncoding = 'raw' | 'gzip';

export const FRAME_KIND_BINARY = 1;
export const FRAME_KIND_JSON = 2;
export const FRAME_HEADER_SIZE = 9; // [kind: u8, streamId: u32 LE, offset: u32 LE]

/** JSON messages up to this UTF-8 size are sent inline as plain strings. */
export const MAX_INLINE_JSON_BYTES = 16 * 1024;
/** Safe cross-browser WebRTC DataChannel chunk payload size (32 KiB). */
export const DEFAULT_CHUNK_SIZE = 32 * 1024;

/** Safety caps for untrusted peer stream announcements. */
export const MAX_JSON_STREAM_BYTES = 16 * 1024 * 1024;
export const MAX_BINARY_STREAM_BYTES = 128 * 1024 * 1024;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export interface DecodedFrame {
  kind: number;
  streamId: number;
  offset: number;
  payload: Uint8Array;
}

export function encodeFrame(
  kind: number,
  streamId: number,
  offset: number,
  payload: Uint8Array,
): Uint8Array {
  const out = new Uint8Array(FRAME_HEADER_SIZE + payload.byteLength);
  const view = new DataView(out.buffer);
  view.setUint8(0, kind);
  view.setUint32(1, streamId >>> 0, true);
  view.setUint32(5, offset >>> 0, true);
  out.set(payload, FRAME_HEADER_SIZE);
  return out;
}

export function decodeFrame(buffer: ArrayBuffer): DecodedFrame {
  if (buffer.byteLength < FRAME_HEADER_SIZE) {
    throw new Error(`Truncated share frame (${buffer.byteLength} bytes)`);
  }
  const view = new DataView(buffer);
  return {
    kind: view.getUint8(0),
    streamId: view.getUint32(1, true),
    offset: view.getUint32(5, true),
    payload: new Uint8Array(buffer, FRAME_HEADER_SIZE),
  };
}

/**
 * Reassembles contiguous chunks for an ordered reliable DataChannel.
 * Rejects duplicates, gaps, overlaps, and oversized streams so a peer cannot
 * resolve a stream with zero-filled missing bytes.
 */
export class StreamAssembler {
  readonly buffer: Uint8Array;
  private received = 0;

  constructor(
    readonly totalLength: number,
    maxLength: number = MAX_BINARY_STREAM_BYTES,
  ) {
    if (!Number.isSafeInteger(totalLength) || totalLength < 0 || totalLength > maxLength) {
      throw new Error(`Invalid stream length: ${totalLength} (max ${maxLength})`);
    }
    this.buffer = new Uint8Array(totalLength);
  }

  get bytesReceived(): number {
    return this.received;
  }

  get complete(): boolean {
    return this.received === this.totalLength;
  }

  push(offset: number, payload: Uint8Array): boolean {
    if (!Number.isSafeInteger(offset) || offset !== this.received) {
      throw new Error(
        `Non-contiguous chunk (expected offset=${this.received}, got=${offset})`,
      );
    }
    if (offset + payload.byteLength > this.totalLength) {
      throw new Error(
        `Chunk out of bounds (offset=${offset}, len=${payload.byteLength}, total=${this.totalLength})`,
      );
    }
    this.buffer.set(payload, offset);
    this.received += payload.byteLength;
    return this.received === this.totalLength;
  }
}

export interface SendChunkedOptions {
  chunkSize?: number;
  signal?: AbortSignal;
  isClosed?: () => boolean;
}

/**
 * Send `data` as a sequence of framed chunks, honoring optional backpressure
 * (`conn.waitForDrain`) and cancellation (`signal` / `isClosed`).
 * Returns false if aborted before completion.
 */
export async function sendChunked(
  conn: PeerConnection,
  kind: number,
  streamId: number,
  data: Uint8Array,
  opts: SendChunkedOptions = {},
): Promise<boolean> {
  const chunkSize = opts.chunkSize ?? DEFAULT_CHUNK_SIZE;
  for (let offset = 0; offset < data.byteLength; offset += chunkSize) {
    if (opts.signal?.aborted || opts.isClosed?.()) return false;
    if (conn.waitForDrain) {
      await conn.waitForDrain();
      if (opts.signal?.aborted || opts.isClosed?.()) return false;
    }
    const end = Math.min(offset + chunkSize, data.byteLength);
    conn.send(encodeFrame(kind, streamId, offset, data.subarray(offset, end)));
  }
  return true;
}

/** Encode a JSON message, splitting into framed UTF-8 chunks when oversized. */
export async function sendJsonMessage(
  conn: PeerConnection,
  message: unknown,
  nextMsgId: () => number,
  opts: SendChunkedOptions = {},
): Promise<void> {
  const json = JSON.stringify(message);
  if (json.length <= MAX_INLINE_JSON_BYTES / 4) {
    conn.send(json);
    return;
  }
  const encoded = textEncoder.encode(json);
  const inlineLimit = opts.chunkSize
    ? Math.min(MAX_INLINE_JSON_BYTES, opts.chunkSize)
    : MAX_INLINE_JSON_BYTES;
  if (encoded.byteLength <= inlineLimit) {
    conn.send(json);
    return;
  }
  const compressed = gzipSync(encoded);
  const useGzip = compressed.byteLength < encoded.byteLength;
  const payload = useGzip ? compressed : encoded;
  const encoding: JsonEncoding = useGzip ? 'gzip' : 'raw';
  const msgId = nextMsgId();
  conn.send(
    JSON.stringify({ t: 'json_start', msgId, byteLength: payload.byteLength, encoding }),
  );
  await sendChunked(conn, FRAME_KIND_JSON, msgId, payload, opts);
}

/** Decompress gzip bytes while enforcing an upper bound on output size. */
export function gunzipBounded(bytes: Uint8Array, maxBytes: number): Uint8Array {
  const chunks: Uint8Array[] = [];
  let total = 0;
  const gunzip = new Gunzip((chunk) => {
    total += chunk.byteLength;
    if (total > maxBytes) {
      throw new Error(`Decompressed JSON exceeds limit (${maxBytes} bytes)`);
    }
    chunks.push(chunk);
  });
  gunzip.push(bytes, true);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

export function decodeJsonBytes(bytes: Uint8Array): unknown {
  return JSON.parse(textDecoder.decode(bytes));
}

export function decodeJsonPayload(
  bytes: Uint8Array,
  encoding: JsonEncoding,
  maxBytes: number = MAX_JSON_STREAM_BYTES,
): unknown {
  const plain = encoding === 'gzip' ? gunzipBounded(bytes, maxBytes) : bytes;
  return decodeJsonBytes(plain);
}
