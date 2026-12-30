import type { GrassArea } from 'autoangel';
import { SWAY_FRAMES } from './wind';

/** Grass grows by squares of this many cells along a side, each with its own random numbers. */
const BLOCK_CELLS = 16;
/** Tufts are a little below the ground, in meters. */
const SINK = 0.02;
/** Position, two parts of the turn and the delay in the wind. */
export const TUFT_FLOATS = 6;

/** The Marsaglia-Zaman generator that the game uses, so that grass grows in the same places. */
export function randomNumbers(seed: number): () => number {
  let i = Math.floor(seed / 177) % 177 + 2;
  let j = (seed % 177) + 2;
  let k = Math.floor(seed / 169) % 178 + 1;
  let l = seed % 169;
  const state = Array.from({ length: 97 }, () => {
    let value = 0;
    for (let bit = 0.5; bit >= 2 ** -24; bit /= 2) {
      const m = (((i * j) % 179) * k) % 179;
      [i, j, k] = [j, k, m];
      l = (53 * l + 1) % 169;
      if ((l * m) % 64 >= 32) value += bit;
    }
    return value;
  });
  let c = 362436 / 16777216;
  let [a, b] = [96, 32];
  return () => {
    let value = state[a] - state[b];
    if (value <= 0) value++;
    state[a] = value;
    a = (a + 96) % 97;
    b = (b + 96) % 97;
    c -= 7654321 / 16777216;
    if (c < 0) c += 16777213 / 16777216;
    value -= c;
    return value < 0 ? value + 1 : value;
  };
}

/** For each cell: two shifts, angle, size and delay in the wind. */
const CELL_NUMBERS = 5;

/** Random numbers of the cells of a block by its seed, from 0 to 1. */
const layouts = new Map<number, Float32Array>();

function layoutOf(seed: number): Float32Array {
  let layout = layouts.get(seed);
  if (!layout) {
    const random = randomNumbers(seed);
    layout = Float32Array.from({ length: BLOCK_CELLS ** 2 * CELL_NUMBERS }, random);
    layouts.set(seed, layout);
  }
  return layout;
}

/** Heights of the ground on a square grid; row 0 is at the maximum Z. */
export interface GroundSquare {
  left: number;
  top: number;
  size: number;
  /** Cells along a side. */
  grid: number;
  heights: Float32Array;
}

/** Height of the ground as it is drawn, by triangles of `createGrid`. */
export function groundHeight({ left, top, size, grid, heights }: GroundSquare, x: number, z: number): number {
  const place = (meters: number) => {
    const at = (meters / size) * grid;
    const cell = Math.min(grid - 1, Math.max(0, Math.floor(at)));
    return [cell, at - cell];
  };
  const [col, u] = place(x - left);
  const [row, v] = place(top - z);
  const a = row * (grid + 1) + col;
  const b = a + grid + 1;
  return u + v < 1
    ? heights[a] + (heights[a + 1] - heights[a]) * u + (heights[b] - heights[a]) * v
    : heights[b + 1] + (heights[b] - heights[b + 1]) * (1 - u) + (heights[a + 1] - heights[b + 1]) * (1 - v);
}

type Cells = Pick<GrassArea, 'left' | 'top' | 'cell_size' | 'rows' | 'cols'>;

/** Cells of an area whose tufts may stand on a square of the ground; null when there are none.
 * A tuft is up to half a cell away from the corner of its cell. */
export function overlap(
  { left, top, cell_size: cell, rows, cols }: Cells, square: Pick<GroundSquare, 'left' | 'top' | 'size'>,
): { rows: [number, number]; cols: [number, number] } | null {
  const range = (start: number, count: number): [number, number] => [
    Math.max(0, Math.ceil(start / cell - 0.5)), Math.min(count, Math.floor((start + square.size) / cell + 0.5) + 1),
  ];
  const own = { rows: range(top - square.top, rows), cols: range(square.left - left, cols) };
  return own.rows[0] < own.rows[1] && own.cols[0] < own.cols[1] ? own : null;
}

/**
 * Add the tufts of an area that stand on a square of the ground to `tufts`, in scene space:
 * position, the cosine and the sine of the angle, both multiplied by the scale, and the place
 * in `GrassWind.sway`.
 */
export function scatterGrass(
  area: Cells,
  /** A bit for each cell, as the parser returns them. */
  bits: Uint8Array | number[],
  { scale, scale_variation: variation }: { scale: number; scale_variation: number },
  ground: GroundSquare,
  tufts: number[],
): void {
  const own = overlap(area, ground);
  if (!own) return;
  const { left, top, cell_size: cell, cols } = area;
  for (let row = own.rows[0]; row < own.rows[1]; row++) {
    for (let col = own.cols[0]; col < own.cols[1]; col++) {
      if (!(bits[(row * cols + col) >> 3] & (0x80 >> (col & 7)))) continue;
      const [inRow, inCol] = [row % BLOCK_CELLS, col % BLOCK_CELLS];
      const layout = layoutOf(row - inRow + col - inCol);
      const i = (inRow * BLOCK_CELLS + inCol) * CELL_NUMBERS;
      const x = left + (col + layout[i] - 0.5) * cell;
      const z = top - (row - layout[i + 1] + 0.5) * cell;
      // The next square has the tufts on the far edges.
      const [east, south] = [x - ground.left, ground.top - z];
      if (east < 0 || east >= ground.size || south < 0 || south >= ground.size) continue;
      const angle = layout[i + 2] * 6.28;
      const size = scale * (1 - variation + 2 * variation * layout[i + 3]);
      // Gusts run along X.
      const sway = Math.floor(Math.abs(x - 10000) * 2 + layout[i + 4] * 10) % SWAY_FRAMES;
      tufts.push(x, groundHeight(ground, x, z) - SINK, -z, Math.cos(angle) * size, Math.sin(angle) * size, sway);
    }
  }
}
