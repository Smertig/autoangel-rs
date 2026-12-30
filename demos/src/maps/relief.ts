import type { MapOverview } from './worker-protocol';

export type Theme = 'light' | 'dark';

export interface Palette {
  /** Color of the distance and the empty space. */
  mist: string;
  ink: string;
  /** Opacity of the minor and the major contour lines. */
  contours: [number, number];
  water: string;
  /** Terrain colors from the lowest to the highest at `RAMP_STOPS`. */
  ramp: string[];
}

export const RAMP_STOPS = [0, 0.22, 0.42, 0.68, 0.86, 1];

export const PALETTES: Record<Theme, Palette> = {
  light: {
    mist: '#e9e7d8',
    ink: '#28433c',
    contours: [0.2, 0.38],
    water: '#83a9ad',
    ramp: ['#617e76', '#92ad95', '#b9c4a0', '#d3c49f', '#e4d7b8', '#f6eeda'],
  },
  dark: {
    mist: '#20333e',
    ink: '#c9d8b9',
    contours: [0.13, 0.26],
    water: '#1c4d66',
    ramp: ['#263f47', '#375a5b', '#54766d', '#797f6b', '#9d9881', '#cbc6ae'],
  },
};

/** Put heights of a square of the relief, by its row and column, into those of the whole map. */
export function placeRelief(map: MapOverview, row: number, col: number, heights: Float32Array): void {
  const cells = reliefCells(map);
  for (let r = 0; r <= cells; r++) {
    const line = heights.subarray(r * (cells + 1), (r + 1) * (cells + 1));
    map.heights.set(line, (row * cells + r) * map.cols + col * cells);
  }
}

/** Cells of the `heights` grid along the side of a square of the relief. */
export function reliefCells({ cols, blockCols, reliefBlocks }: MapOverview): number {
  return ((cols - 1) / blockCols) * reliefBlocks;
}

/** Normals of a square of the relief; at its edges they depend on the squares around. */
export function reliefNormals(map: MapOverview, row: number, col: number): Float32Array {
  const { heights, rows, cols } = map;
  const cells = reliefCells(map);
  const cell = map.width / (cols - 1);
  const normals = new Float32Array((cells + 1) ** 2 * 3);
  /** Where there is no neighbor, the point itself takes its place. */
  const slope = (i: number, before: number, after: number) => {
    const from = Number.isNaN(heights[before]) ? i : before;
    const to = Number.isNaN(heights[after]) ? i : after;
    return from === to ? 0 : (heights[to] - heights[from]) / (from === i || to === i ? cell : 2 * cell);
  };
  for (let r = row * cells, out = 0; r <= (row + 1) * cells; r++) {
    for (let c = col * cells; c <= (col + 1) * cells; c++, out += 3) {
      const i = r * cols + c;
      const x = -slope(i, c > 0 ? i - 1 : i, c < cols - 1 ? i + 1 : i);
      const z = -slope(i, r > 0 ? i - cols : i, r < rows - 1 ? i + cols : i);
      const size = Math.hypot(x, 1, z);
      normals.set([x / size, 1 / size, z / size], out);
    }
  }
  return normals;
}

/** Heights mapped to the ends of the color ramp, without rare extremes. */
export function heightRange(heights: Float32Array): [number, number] {
  const step = Math.max(1, Math.floor(heights.length / 20000));
  const sample: number[] = [];
  for (let i = 0; i < heights.length; i += step) if (!Number.isNaN(heights[i])) sample.push(heights[i]);
  sample.sort((a, b) => a - b);
  const low = sample[Math.floor(sample.length * 0.02)];
  const high = sample[Math.floor(sample.length * 0.98)];
  // Nearly flat maps would otherwise turn tiny bumps into mountains.
  return [low, Math.max(high, low + 60)];
}

function rgb(hex: string): number[] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

/** Height of the water over each cell of the relief, where there is any. */
function waterLevels({ width, length, rows, cols, water }: MapOverview): Float32Array {
  const levels = new Float32Array((rows - 1) * (cols - 1)).fill(-Infinity);
  // The cells whose middle is inside.
  const col = (x: number) => Math.min(cols - 1, Math.max(0, Math.round((x / width + 0.5) * (cols - 1))));
  const row = (z: number) => Math.min(rows - 1, Math.max(0, Math.round((z / length + 0.5) * (rows - 1))));
  for (const { left, top, right, bottom, height } of water) {
    for (let r = row(top); r < row(bottom); r++) {
      for (let c = col(left); c < col(right); c++) {
        const i = r * (cols - 1) + c;
        levels[i] = Math.max(levels[i], height);
      }
    }
  }
  return levels;
}

/** Draw what is loaded from above: tinted heights, water, shaded slopes, contours, buildings. */
export function drawRelief(canvas: HTMLCanvasElement | OffscreenCanvas, map: MapOverview, theme: Theme): void {
  const { rows, cols, heights } = map;
  const palette = PALETTES[theme];
  const ramp = palette.ramp.map(rgb);
  const ink = rgb(palette.ink);
  const water = rgb(palette.water);
  const levels = waterLevels(map);
  const [low, high] = heightRange(heights);
  const interval = high - low > 150 ? 50 : 10;
  const cell = map.width / (cols - 1);

  canvas.width = cols - 1;
  canvas.height = rows - 1;
  const context = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  const image = context.createImageData(canvas.width, canvas.height);
  let out = 0;
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const i = r * cols + c;
      const y = heights[i];
      const east = heights[i + 1];
      const south = heights[i + cols];
      // Not loaded yet.
      if (Number.isNaN(y + east + south)) {
        out += 4;
        continue;
      }

      const t = Math.min(1, Math.max(0, (y - low) / (high - low)));
      const stop = Math.max(1, RAMP_STOPS.findIndex((s) => s >= t));
      const mix = (t - RAMP_STOPS[stop - 1]) / (RAMP_STOPS[stop] - RAMP_STOPS[stop - 1]);
      const shade = Math.min(1.2, Math.max(0.55, 1 + ((east - y + (south - y)) / cell) * 0.35));
      const level = Math.floor(y / interval);
      const line = level !== Math.floor(east / interval) || level !== Math.floor(south / interval)
        ? palette.contours[1]
        : 0;
      const wet = y < levels[r * (cols - 1) + c] ? 0.8 : 0;
      for (let k = 0; k < 3; k++) {
        const ground = (ramp[stop - 1][k] * (1 - mix) + ramp[stop][k] * mix) * shade;
        const tint = ground * (1 - wet) + water[k] * wet;
        image.data[out++] = tint * (1 - line) + ink[k] * line;
      }
      image.data[out++] = 255;
    }
  }
  context.putImageData(image, 0, 0);

  const dot = Math.max(1, canvas.width / 220);
  context.fillStyle = palette.ink;
  context.globalAlpha = 0.55;
  for (const { pos } of map.buildings) {
    const x = (pos[0] / map.width + 0.5) * canvas.width;
    const y = (pos[2] / map.length + 0.5) * canvas.height;
    if (Number.isNaN(heights[Math.floor(y) * cols + Math.floor(x)])) continue;
    context.fillRect(x - dot / 2, y - dot / 2, dot, dot);
  }
  context.globalAlpha = 1;
}
