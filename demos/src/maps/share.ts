/** Sharing of maps through the relay: what the host answers and how a guest reads it. */

import { EMPTY_PACKAGE_VIEW, type PackageView } from '@shared/package';
import { normalizePath } from '@shared/util/path';
import { fetchRelay, relayRequestUrl, type ShareHostHandler } from '@shared/share/relay';
import { findAddableFiles, type AddableFiles, type ClientFiles, type MapFiles } from './client-files';
import { mapFileId } from './edits/store';
import { cached, type LoadPreview, type MapPreview, type Previews } from './previews';
import type { Theme } from './relief';

const OP_MAPS = 'maps';
const OP_MAP_FILE = 'map-file';
/**
 * A picture of a map for the atlas, in the colors of `theme`. The reply is packed like
 * `archive-files`: JSON with the map's size, then the image.
 */
const OP_MAP_PREVIEW = 'map-preview';
/**
 * Several files from archives at once: `paths` separated by newlines. The reply is the size
 * of each as a little-endian int32, -1 for a missing one, then their contents in a row.
 * A map needs thousands of small files, and every relay request counts towards its daily limit.
 */
const OP_ARCHIVE_FILES = 'archive-files';
/** `AddableFiles` as JSON packed by gzip: there are more than a hundred thousand paths. */
const OP_ADDABLE_FILES = 'addable-files';

/** Keeps request URLs within what servers accept. */
const MAX_QUERY_LENGTH = 6000;
/** The relay caps concurrent requests per room, shared by all guests. */
const MAX_REQUESTS = 6;
/** Fewer, because the host reads whole maps for them and the relay does not wait long. */
const MAX_PREVIEW_REQUESTS = 4;

/** How loading of the archives ended; `ready` also when it failed. */
export interface ArchivesState {
  ready: boolean;
  error: string | null;
}

export interface MapsManifest {
  /** File names by map name. */
  maps: Record<string, string[]>;
  /** What the guest's edits of each map are kept by, see `mapFileId`. Hosts with an older page send none. */
  editIds?: Record<string, string>;
  archives: ArchivesState;
}

export function isValidManifest(raw: unknown): raw is MapsManifest {
  const { maps, editIds = {}, archives } = (raw ?? {}) as Partial<MapsManifest>;
  return (
    typeof maps === 'object' && maps !== null &&
    Object.values(maps).every((names) => Array.isArray(names) && names.every((n) => typeof n === 'string')) &&
    typeof editIds === 'object' && editIds !== null &&
    Object.values(editIds).every((id) => typeof id === 'string') &&
    typeof archives?.ready === 'boolean' &&
    (archives.error === null || typeof archives.error === 'string')
  );
}

export function createMapsRelayHandler(
  getShared: () => { client: ClientFiles | null; archives: ArchivesState },
  pkg: PackageView,
  loadPreview: LoadPreview,
): ShareHostHandler {
  const packedPreview = cached(async (_key: string, map: string, theme: Theme) =>
    packPreview(await loadPreview(map, theme)));
  return async (op, query) => {
    const { client, archives } = getShared();
    switch (op) {
      case OP_MAPS: {
        const maps = Object.fromEntries(
          [...(client?.maps ?? [])].map(([name, files]) => [name, [...files.keys()]]),
        );
        const editIds = Object.fromEntries(
          [...(client?.maps ?? [])].map(([name, files]) => [name, mapFileId(name, files)!]),
        );
        return {
          contentType: 'application/json',
          body: JSON.stringify({ maps, editIds, archives } satisfies MapsManifest),
          target: 'map list',
        };
      }
      case OP_MAP_FILE: {
        const target = `${query.map}/${query.name}`;
        const file = client?.maps.get(query.map)?.get(query.name);
        if (!(file instanceof File)) return { status: 404, error: `${target} is not open`, target };
        return {
          contentType: 'application/octet-stream',
          body: new Uint8Array(await file.arrayBuffer()),
          target,
        };
      }
      case OP_MAP_PREVIEW: {
        const target = `preview of ${query.map}`;
        if (!client?.maps.has(query.map)) return { status: 404, error: `${query.map} is not open`, target };
        const theme = query.theme === 'dark' ? 'dark' : 'light';
        const body = await packedPreview(`${theme}:${query.map}`, query.map, theme);
        return { contentType: 'application/octet-stream', body, target };
      }
      case OP_ARCHIVE_FILES: {
        if (!query.paths) return { status: 400, error: 'No paths requested' };
        const paths = query.paths.split('\n');
        const files = await Promise.all(paths.map((path) => pkg.read(path)));
        return {
          contentType: 'application/octet-stream',
          body: packFiles(files),
          target: paths.length === 1 ? paths[0] : `${paths[0]} and ${paths.length - 1} more`,
        };
      }
      case OP_ADDABLE_FILES: {
        const json = new Blob([JSON.stringify(findAddableFiles(pkg) satisfies AddableFiles)]);
        const packed = new Response(json.stream().pipeThrough(new CompressionStream('gzip')));
        return {
          contentType: 'application/octet-stream',
          body: new Uint8Array(await packed.arrayBuffer()),
          target: 'list of models and buildings',
        };
      }
      default:
        return { status: 404, error: `Unknown operation: ${op}` };
    }
  };
}

export function packFiles(files: Array<Uint8Array | null>): Uint8Array {
  const header = files.length * 4;
  const body = new Uint8Array(files.reduce((sum, f) => sum + (f?.length ?? 0), header));
  const sizes = new DataView(body.buffer);
  let offset = header;
  files.forEach((file, i) => {
    sizes.setInt32(i * 4, file?.length ?? -1, true);
    if (!file) return;
    body.set(file, offset);
    offset += file.length;
  });
  return body;
}

/** Reads files packed by `packFiles`, giving each one as soon as it has arrived. */
export async function receiveFiles(
  response: Response,
  count: number,
  onFile: (index: number, file: Uint8Array<ArrayBuffer> | null) => void,
): Promise<void> {
  const reader = response.body!.getReader();
  const sizes = new DataView(new ArrayBuffer(count * 4));
  let index = -1;
  /** What is being received: first the sizes, then the file at `index`. */
  let target: Uint8Array<ArrayBuffer> | null = new Uint8Array(sizes.buffer);
  let filled = 0;

  function next(): void {
    if (index >= 0) onFile(index, target);
    index++;
    filled = 0;
    while (index < count && sizes.getInt32(index * 4, true) < 0) onFile(index++, null);
    target = index < count ? new Uint8Array(sizes.getInt32(index * 4, true)) : null;
  }

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    for (let offset = 0; target && offset < value.length;) {
      const part = value.subarray(offset, offset + target.length - filled);
      target.set(part, filled);
      filled += part.length;
      offset += part.length;
      while (target && filled === target.length) next();
    }
  }
  if (target) throw new Error('The host sent incomplete files');
}

async function packPreview({ width, length, picture }: MapPreview): Promise<Uint8Array> {
  const image = await (picture as OffscreenCanvas).convertToBlob({ type: 'image/webp' });
  return packFiles([
    new TextEncoder().encode(JSON.stringify({ width, length })),
    new Uint8Array(await image.arrayBuffer()),
  ]);
}

export interface GuestRoom {
  relayUrl: string;
  roomCode: string;
  guestId: string;
}

export async function fetchManifest(
  { relayUrl, roomCode, guestId }: GuestRoom,
  signal: AbortSignal,
): Promise<MapsManifest> {
  const response = await fetchRelay(relayUrl, roomCode, OP_MAPS, {}, { signal, guestId });
  const raw: unknown = await response.json();
  if (!isValidManifest(raw)) throw new Error('This link does not lead to shared maps.');
  return raw;
}

export async function fetchAddableFiles(
  { relayUrl, roomCode, guestId }: GuestRoom,
  signal: AbortSignal,
): Promise<AddableFiles> {
  const packed = await fetchRelay(relayUrl, roomCode, OP_ADDABLE_FILES, {}, { signal, guestId });
  const { models, buildings }: Partial<AddableFiles> =
    await new Response(packed.body!.pipeThrough(new DecompressionStream('gzip'))).json();
  if (![models, buildings].every((paths) => Array.isArray(paths) && paths.every((p) => typeof p === 'string'))) {
    throw new Error('The host sent a wrong list of models and buildings');
  }
  return { models: models!, buildings: buildings! };
}

/** Maps of the host; their files are URLs, so that the worker fetches them itself. */
export function remoteMaps(
  { relayUrl, roomCode, guestId }: GuestRoom,
  maps: MapsManifest['maps'],
): Map<string, MapFiles> {
  return new Map(
    Object.entries(maps).map(([map, names]) => [
      map,
      new Map(names.map((name) => [
        name, relayRequestUrl(relayUrl, roomCode, OP_MAP_FILE, { map, name }, guestId),
      ])),
    ]),
  );
}

/** Previews drawn by the host. */
export function remotePreviews({ relayUrl, roomCode, guestId }: GuestRoom): Previews {
  const waiting: Array<() => void> = [];
  let active = 0;

  async function request(map: string, theme: Theme): Promise<Array<Uint8Array<ArrayBuffer> | null>> {
    if (active < MAX_PREVIEW_REQUESTS) active++;
    else await new Promise<void>((start) => { waiting.push(start); });
    try {
      const response = await fetchRelay(relayUrl, roomCode, OP_MAP_PREVIEW, { map, theme }, { guestId });
      const files: Array<Uint8Array<ArrayBuffer> | null> = [];
      await receiveFiles(response, 2, (i, file) => { files[i] = file; });
      return files;
    } finally {
      // The latest are what the guest looks at now.
      const next = waiting.pop();
      if (next) next();
      else active--;
    }
  }

  const load = cached(async (_key: string, map: string, theme: Theme): Promise<MapPreview> => {
    const [size, image] = await request(map, theme);
    const { width, length } = JSON.parse(new TextDecoder().decode(size!)) as { width: number; length: number };
    return { width, length, picture: await createImageBitmap(new Blob([image!])) };
  });
  return { load: (map, theme) => load(`${theme}:${map}`, map, theme), isCheap: () => true };
}

interface Read {
  path: string;
  resolve: (file: Uint8Array | null) => void;
  reject: (error: unknown) => void;
}

/** Archives of the host. Reads that wait at the same time share requests. */
export function createRemotePackage(
  { relayUrl, roomCode, guestId }: GuestRoom,
  fetchImpl?: typeof fetch,
): PackageView {
  const queue: Read[] = [];
  let active = 0;

  function takeBatch(): Read[] {
    let length = 0;
    let count = 0;
    while (count < queue.length) {
      length += encodeURIComponent(queue[count].path).length + 3;
      if (count > 0 && length > MAX_QUERY_LENGTH) break;
      count++;
    }
    return queue.splice(0, count);
  }

  function pump(): void {
    while (active < MAX_REQUESTS && queue.length > 0) void send(takeBatch());
  }

  async function send(batch: Read[]): Promise<void> {
    active++;
    try {
      const paths = batch.map((read) => read.path).join('\n');
      const response = await fetchRelay(
        relayUrl, roomCode, OP_ARCHIVE_FILES, { paths }, { guestId, fetchImpl },
      );
      await receiveFiles(response, batch.length, (i, file) => batch[i].resolve(file));
    } catch (e) {
      // This does nothing to the reads that already have their files.
      batch.forEach((read) => read.reject(e));
    } finally {
      active--;
      pump();
    }
  }

  return {
    ...EMPTY_PACKAGE_VIEW,
    // The host doesn't list its files, so reading tells whether there is one.
    resolve: normalizePath,
    resolveEngine: (path, [prefix]) => normalizePath(prefix + path),
    read: (path) =>
      new Promise((resolve, reject) => {
        queue.push({ path, resolve, reject });
        if (queue.length === 1) queueMicrotask(pump);
      }),
  };
}
