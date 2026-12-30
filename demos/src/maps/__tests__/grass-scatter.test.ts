import { describe, expect, it } from 'vitest';
import { type GroundSquare, groundHeight, overlap, randomNumbers, scatterGrass, TUFT_FLOATS } from '../grass-scatter';

const flat = (left: number, top: number, height = 10): GroundSquare => ({
  left, top, size: 16, grid: 2, heights: new Float32Array(9).fill(height),
});
const kind = { scale: 2, scale_variation: 0.25 };
const area = { left: 0, top: 32, cell_size: 0.5, rows: 64, cols: 64 };

function scatter(bits: Uint8Array, ground: GroundSquare): number[][] {
  const tufts: number[] = [];
  scatterGrass(area, bits, kind, ground, tufts);
  return Array.from({ length: tufts.length / TUFT_FLOATS }, (_, i) => tufts.slice(i * TUFT_FLOATS, (i + 1) * TUFT_FLOATS));
}

describe('randomNumbers', () => {
  it('gives the same numbers as the generator of the game', () => {
    // Printed by the game's own class: the first three numbers and the 1280th.
    for (const [seed, ...expected] of [
      [0, 0.345116496086, 0.08014267683, 0.178243935108, 0.876632273197],
      [992, 0.853631317616, 0.880874514580, 0.993850767612, 0.087976515293],
    ]) {
      const random = randomNumbers(seed);
      const numbers = Array.from({ length: 1280 }, random);
      [...numbers.slice(0, 3), numbers[1279]].forEach((value, i) => expect(value).toBeCloseTo(expected[i], 11));
    }
  });
});

describe('groundHeight', () => {
  it('follows the two triangles of a cell', () => {
    // One cell: 0 and 10 at the maximum Z, 20 and 100 at the minimum.
    const ground = { left: 100, top: 50, size: 10, grid: 1, heights: new Float32Array([0, 10, 20, 100]) };
    const at = (x: number, z: number) => groundHeight(ground, x, z);
    expect([at(100, 50), at(110, 50), at(100, 40), at(110, 40)]).toEqual([0, 10, 20, 100]);
    expect(at(102.5, 47.5)).toBeCloseTo(7.5);
    expect(at(107.5, 42.5)).toBeCloseTo(57.5);
  });
});

describe('overlap', () => {
  it('includes cells whose tufts may cross the border of the square', () => {
    expect(overlap(area, { left: 0, top: 32, size: 16 })).toEqual({ rows: [0, 33], cols: [0, 33] });
    expect(overlap(area, { left: 16, top: 16, size: 16 })).toEqual({ rows: [32, 64], cols: [32, 64] });
    expect(overlap(area, { left: -32, top: 32, size: 16 })).toBeNull();
    expect(overlap(area, { left: 0, top: 48.5, size: 16 })).toBeNull();
  });
});

describe('scatterGrass', () => {
  it('plants a tuft for every bit near its cell, in scene space', () => {
    const bits = new Uint8Array(64 * 8);
    bits[2 * 8] = 0x80 >> 5; // Row 2, column 5.
    const [[x, y, z, cos, sin], ...rest] = scatter(bits, flat(0, 32));
    expect(rest).toEqual([]);
    expect(Math.abs(x - 2.5)).toBeLessThanOrEqual(0.25);
    expect(y).toBeCloseTo(9.98);
    expect(Math.abs(z + 31)).toBeLessThanOrEqual(0.25);
    expect(Math.abs(Math.hypot(cos, sin) - 2)).toBeLessThanOrEqual(0.5);
  });

  it('delays the wind along X, with a random part of up to 10 frames', () => {
    const bits = new Uint8Array(64 * 8).fill(0xff);
    const delays = scatter(bits, flat(0, 32)).map(([x, , , , , sway]) => {
      expect(Number.isInteger(sway) && sway >= 0 && sway < 80).toBe(true);
      return (((sway - (10000 - x) * 2) % 80) + 80) % 80;
    });
    // The whole delay is rounded down.
    const fromZero = delays.map((delay) => (delay > 70 ? delay - 80 : delay));
    expect(Math.min(...fromZero)).toBeGreaterThan(-1);
    expect(Math.max(...fromZero)).toBeLessThan(10);
    expect(Math.max(...fromZero)).toBeGreaterThan(8);
  });

  it('gives every tuft to the square that it stands on', () => {
    const bits = new Uint8Array(64 * 8).fill(0xff);
    const tufts: number[][] = [];
    // The area covers four of the squares; tufts of its edges stand on the others.
    for (const left of [-16, 0, 16, 32]) {
      for (const top of [48, 32, 16, 0]) {
        const height = left * 100 + top;
        for (const tuft of scatter(bits, flat(left, top, height))) {
          const [x, y, z] = tuft;
          expect([Math.floor(x / 16) * 16, Math.ceil(-z / 16) * 16]).toEqual([left, top]);
          expect(y).toBeCloseTo(height - 0.02);
          tufts.push(tuft);
        }
      }
    }
    expect(tufts).toHaveLength(4096);
    expect(new Set(tufts.map(([x, , z]) => `${x}:${z}`)).size).toBe(4096);
  });
});
