import type { WaterArea } from 'autoangel';

/** Water over a rectangle in scene space; `top` is at the minimum Z. */
export interface WaterRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  height: number;
}

/** Parts of one sea differ by fractions of a millimeter in the game's files, in meters. */
const SAME_LEVEL = 0.01;

/**
 * Cover the cells of all areas with few rectangles that do not overlap at the same height
 * and do not go out of a map of the given size.
 */
export function mergeWater(areas: WaterArea[], width: number, length: number): WaterRect[] {
  const levels: WaterArea[][] = [];
  for (const area of [...areas].sort((a, b) => a.height - b.height)) {
    const level = levels.at(-1);
    if (level && area.height - level[0].height < SAME_LEVEL) level.push(area);
    else levels.push([area]);
  }
  return levels.flatMap(mergeLevel)
    .map(({ left, top, right, bottom, height }) => ({
      left: Math.max(left, -width / 2),
      top: Math.max(top, -length / 2),
      right: Math.min(right, width / 2),
      bottom: Math.min(bottom, length / 2),
      height,
    }))
    .filter((r) => r.left < r.right && r.top < r.bottom);
}

/** Grids of areas may be shifted against each other, so all their lines make a common one. */
function mergeLevel(areas: WaterArea[]): WaterRect[] {
  const lines = (from: number, cell: number, count: number) =>
    Array.from({ length: count + 1 }, (_, i) => from + i * cell);
  const sorted = (values: number[]) => [...new Set(values)].sort((a, b) => a - b);
  const columns = areas.map((a) => lines(a.left, a.cell_size, a.cols));
  const rows = areas.map((a) => lines(-a.top, a.cell_size, a.rows));
  const xs = sorted(columns.flat());
  const zs = sorted(rows.flat());
  const xIndex = new Map(xs.map((x, i) => [x, i]));
  const zIndex = new Map(zs.map((z, i) => [z, i]));

  const covered = new Uint8Array(xs.length * zs.length);
  areas.forEach((area, k) => {
    area.cells.forEach((wet, i) => {
      if (!wet) return;
      const row = Math.floor(i / area.cols);
      const col = i % area.cols;
      const [left, right] = [xIndex.get(columns[k][col])!, xIndex.get(columns[k][col + 1])!];
      for (let z = zIndex.get(rows[k][row])!; z < zIndex.get(rows[k][row + 1])!; z++) {
        covered.fill(1, z * xs.length + left, z * xs.length + right);
      }
    });
  });

  const { height } = areas[0];
  const rects: WaterRect[] = [];
  /** Rectangles that reach the current row, by their sides. */
  let open = new Map<string, WaterRect>();
  for (let z = 0; z < zs.length - 1; z++) {
    const next = new Map<string, WaterRect>();
    for (let x = 0; x < xs.length - 1; x++) {
      if (!covered[z * xs.length + x]) continue;
      const start = x;
      while (covered[z * xs.length + x]) x++;
      const key = `${start}:${x}`;
      let rect = open.get(key);
      if (!rect) {
        rect = { left: xs[start], top: zs[z], right: xs[x], bottom: 0, height };
        rects.push(rect);
      }
      rect.bottom = zs[z + 1];
      next.set(key, rect);
    }
    open = next;
  }
  return rects;
}
