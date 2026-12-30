import type { WaterArea } from 'autoangel';
import { describe, expect, it } from 'vitest';
import { mergeWater } from '../water-rects';

/** Rows of cells: `#` has water. */
function area(left: number, top: number, cell_size: number, rows: string[], height = 5): WaterArea {
  return {
    left, top, cell_size, height,
    rows: rows.length, cols: rows[0].length,
    cells: [...rows.join('')].map((c) => c === '#'),
  };
}
const size = ({ left, top, right, bottom }: ReturnType<typeof mergeWater>[number]) =>
  (right - left) * (bottom - top);

describe('mergeWater', () => {
  it('joins cells and mirrors Z', () => {
    expect(mergeWater([area(0, 30, 10, ['##.', '##.', '..#'])], 100, 100)).toEqual([
      { left: 0, top: -30, right: 20, bottom: -10, height: 5 },
      { left: 20, top: -10, right: 30, bottom: 0, height: 5 },
    ]);
  });

  it('covers a place once where shifted areas overlap', () => {
    const rects = mergeWater([area(0, 0, 20, ['##', '##']), area(30, -30, 20, ['#'])], 200, 200);
    expect(rects.reduce((sum, r) => sum + size(r), 0)).toBe(1600 + 400 - 100);
  });

  it('joins levels that differ by rounding', () => {
    const rects = mergeWater([area(0, 0, 10, ['#'], 5.0049), area(0, 0, 10, ['#'], 5.0051)], 100, 100);
    expect(rects).toHaveLength(1);
  });

  it('keeps water of other heights', () => {
    const rects = mergeWater([area(0, 0, 10, ['#'], 5), area(0, 0, 10, ['#'], 8)], 100, 100);
    expect(rects.map((r) => r.height)).toEqual([5, 8]);
  });

  it('cuts off what is outside of the map', () => {
    expect(mergeWater([area(40, 60, 20, ['##'])], 100, 100)).toEqual([
      { left: 40, top: -50, right: 50, bottom: -40, height: 5 },
    ]);
  });
});
