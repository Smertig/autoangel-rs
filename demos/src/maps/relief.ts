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

/** Heights mapped to the ends of the color ramp, without rare extremes. */
export function heightRange(heights: Float32Array): [number, number] {
  const step = Math.max(1, Math.floor(heights.length / 20000));
  const sample: number[] = [];
  for (let i = 0; i < heights.length; i += step) sample.push(heights[i]);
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

/** Draw the map from above: tinted heights, water, shaded slopes, contours, buildings. */
export function drawRelief(canvas: HTMLCanvasElement, map: MapOverview, theme: Theme): void {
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
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(canvas.width, canvas.height);
  let out = 0;
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const i = r * cols + c;
      const y = heights[i];
      const east = heights[i + 1];
      const south = heights[i + cols];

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
    context.fillRect(x - dot / 2, y - dot / 2, dot, dot);
  }
  context.globalAlpha = 1;
}
