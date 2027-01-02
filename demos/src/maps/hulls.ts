import type { BmdHull, BmdModel, BmdTransform } from 'autoangel';
import { bmdTransform } from './game-space';
import type { BuildingHulls, BuildingModel } from './worker-protocol';

interface Parser {
  parseBmd(data: Uint8Array): BmdModel;
  parseBmdHulls(data: Uint8Array): BmdHull[];
  transformBmd(data: Uint8Array, transform: BmdTransform): Uint8Array;
}

/** Triangles and edges of convex faces in scene space. */
function draw(hulls: readonly BmdHull[]): Pick<BuildingHulls, 'triangles' | 'edges'> {
  const [triangles, edges]: number[][] = [[], []];
  const add = (to: number[], [x, y, z]: readonly number[]) => to.push(x, y, -z);
  for (const face of hulls.flatMap(({ faces }) => faces)) {
    face.forEach((point, i) => {
      add(edges, point);
      add(edges, face[(i + 1) % face.length]);
      // Reflecting Z turns the corners around, so they are taken in reverse.
      if (i >= 2) [face[0], point, face[i - 1]].forEach((corner) => add(triangles, corner));
    });
  }
  return { triangles: new Float32Array(triangles), edges: new Float32Array(edges) };
}

/** Collision of buildings. For edited ones it is made like for the game's files. */
export function readHulls(models: readonly BuildingModel[], wasm: Parser): { buildings: BuildingHulls[]; errors: string[] } {
  const buildings: BuildingHulls[] = [];
  const errors: string[] = [];
  for (const { id, data, pose } of models) {
    try {
      const file = pose ? wasm.transformBmd(data, bmdTransform(pose)) : data;
      const { pos, dir, up } = pose ?? wasm.parseBmd(data);
      buildings.push({ id, pose: { pos, dir, up, size: pose?.size }, ...draw(wasm.parseBmdHulls(file)) });
    } catch (e) {
      errors.push(`#${id}: ${e instanceof Error ? e.message : e}`);
    }
  }
  return { buildings, errors };
}
