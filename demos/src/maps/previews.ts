import type { CallWorker } from './App';
import type { MapFiles } from './client-files';
import { drawRelief, type Theme } from './relief';
import type { LoadProgress, MapOverview } from './worker-protocol';

const PREVIEW_CELLS = 256;

/** A small picture of a map from above, for the atlas. */
export interface MapPreview {
  /** Size of the map in meters. */
  width: number;
  length: number;
  picture: OffscreenCanvas | ImageBitmap;
}

export type LoadPreview = (
  map: string,
  theme: Theme,
  onProgress?: (progress: LoadProgress) => void,
) => Promise<MapPreview>;

export interface Previews {
  load: LoadPreview;
  /** Whether a preview is there or on its way, or does not need the whole map to be read here. */
  isCheap: (map: string) => boolean;
}

/** Previews drawn from the files of maps; each map is read once. */
export function drawnPreviews(maps: Map<string, MapFiles>, call: CallWorker): Previews {
  const requested = new Set<string>();
  const overview = cached((name: string, onProgress?: (progress: LoadProgress) => void) => {
    const files = maps.get(name);
    if (!files) return Promise.reject(new Error(`${name} is not open`));
    requested.add(name);
    const result = call<MapOverview>({ type: 'preview', name, files, maxCells: PREVIEW_CELLS }, [], onProgress);
    result.catch(() => requested.delete(name));
    return result;
  });
  return {
    load: async (name, theme, onProgress) => {
      const map = await overview(name, onProgress);
      const picture = new OffscreenCanvas(1, 1);
      drawRelief(picture, map, theme);
      return { width: map.width, length: map.length, picture };
    },
    isCheap: (name) => requested.has(name),
  };
}

/** Copy a preview to a canvas on the page. */
export function showPreview(canvas: HTMLCanvasElement, { picture }: MapPreview): void {
  canvas.width = picture.width;
  canvas.height = picture.height;
  canvas.getContext('2d')!.drawImage(picture, 0, 0);
}

/** Remember results by the first argument, but let failed ones be tried again. */
export function cached<A extends unknown[], T>(
  load: (key: string, ...rest: A) => Promise<T>,
): (key: string, ...rest: A) => Promise<T> {
  const results = new Map<string, Promise<T>>();
  return (key, ...rest) => {
    let result = results.get(key);
    if (!result) {
      result = load(key, ...rest);
      result.catch(() => results.delete(key));
      results.set(key, result);
    }
    return result;
  };
}
