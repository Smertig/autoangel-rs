import { describe, expect, it } from 'vitest';
import {
  FRAME_KIND_BINARY,
  StreamAssembler,
  decodeFrame,
  decodeJsonPayload,
  encodeFrame,
  gunzipBounded,
  sendChunked,
  sendJsonMessage,
} from '../framing';
import { gzipSync } from 'fflate';
import type { PeerConnection } from '../transport';

function createRecordingConn() {
  const sent: Array<string | Uint8Array> = [];
  const conn: PeerConnection = {
    peerId: 'test-peer',
    send: (data) => {
      sent.push(typeof data === 'string' ? data : data.slice());
    },
    onMessage: () => () => {},
    onClose: () => () => {},
    close: () => {},
  };
  return { conn, sent };
}

describe('share framing', () => {
  it('round-trips a binary frame header and payload', () => {
    const payload = new Uint8Array([1, 2, 3, 4, 255]);
    const encoded = encodeFrame(FRAME_KIND_BINARY, 42, 1024, payload);
    const decoded = decodeFrame(encoded.buffer as ArrayBuffer);
    expect(decoded.kind).toBe(FRAME_KIND_BINARY);
    expect(decoded.streamId).toBe(42);
    expect(decoded.offset).toBe(1024);
    expect(Array.from(decoded.payload)).toEqual([1, 2, 3, 4, 255]);
  });

  it('rejects truncated frames', () => {
    expect(() => decodeFrame(new ArrayBuffer(4))).toThrow(/Truncated/);
  });

  it('reassembles contiguous chunks and rejects duplicates, gaps, overlaps, and bounds errors', () => {
    const asm = new StreamAssembler(6);
    expect(asm.push(0, new Uint8Array([1, 2, 3]))).toBe(false);
    // Duplicate offset 0 must throw instead of filling remaining bytes with zeros.
    expect(() => asm.push(0, new Uint8Array([1, 2, 3]))).toThrow(/Non-contiguous/);
    // Gap must throw.
    expect(() => asm.push(4, new Uint8Array([5, 6]))).toThrow(/Non-contiguous/);
    // Overflow past declared length must throw.
    expect(() => asm.push(3, new Uint8Array([4, 5, 6, 7]))).toThrow(/out of bounds/);
    expect(asm.push(3, new Uint8Array([4, 5, 6]))).toBe(true);
    expect(Array.from(asm.buffer)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(() => new StreamAssembler(100, 32)).toThrow(/Invalid stream length/);
  });

  it('chunks large payloads and aborts cleanly via signal', async () => {
    const { conn, sent } = createRecordingConn();
    const data = new Uint8Array(100);
    data.forEach((_, i) => { data[i] = i; });
    const ok = await sendChunked(conn, FRAME_KIND_BINARY, 7, data, { chunkSize: 32 });
    expect(ok).toBe(true);
    expect(sent).toHaveLength(4);

    const ctrl = new AbortController();
    ctrl.abort();
    const { conn: conn2, sent: sent2 } = createRecordingConn();
    const aborted = await sendChunked(conn2, FRAME_KIND_BINARY, 8, data, {
      chunkSize: 32,
      signal: ctrl.signal,
    });
    expect(aborted).toBe(false);
    expect(sent2).toHaveLength(0);
  });

  it('sends small JSON inline and chunks large JSON messages', async () => {
    const { conn, sent } = createRecordingConn();
    let msgId = 0;
    await sendJsonMessage(conn, { hello: 'world' }, () => ++msgId);
    expect(sent).toHaveLength(1);
    expect(typeof sent[0]).toBe('string');

    const { conn: conn2, sent: sent2 } = createRecordingConn();
    const big = { items: Array.from({ length: 1000 }, (_, i) => `models/very/long/path/${i}.smd`) };
    await sendJsonMessage(conn2, big, () => ++msgId, { chunkSize: 1024 });
    const header = JSON.parse(sent2[0] as string) as { t: string; msgId: number; byteLength: number; encoding: string };
    expect(header).toMatchObject({ t: 'json_start', msgId: 1, encoding: 'gzip' });
    expect(header.byteLength).toBeLessThan(JSON.stringify(big).length / 3);
    expect(sent2.length).toBeGreaterThan(2);

    const asm = new StreamAssembler(header.byteLength);
    for (let i = 1; i < sent2.length; i++) {
      expect(sent2[i]).toBeInstanceOf(Uint8Array);
      const frame = decodeFrame((sent2[i] as Uint8Array).buffer as ArrayBuffer);
      asm.push(frame.offset, frame.payload);
    }
    expect(decodeJsonPayload(asm.buffer, 'gzip')).toEqual(big);
  });

  it('rejects gzip payloads exceeding the decompressed byte limit', () => {
    const repeated = new TextEncoder().encode('a'.repeat(50_000));
    const gz = gzipSync(repeated);
    expect(() => gunzipBounded(gz, 1024)).toThrow(/exceeds limit/);
  });
});
