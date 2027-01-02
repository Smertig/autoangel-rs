import type { BmdHull, BmdModel, BmdTransform } from 'autoangel';
import { describe, expect, it } from 'vitest';
import { readHulls } from '../hulls';
import type { BuildingPose } from '../worker-protocol';

const place = { pos: [10, 20, 30], dir: [0, 0, 1], up: [0, 1, 0] };
const square: BmdHull = { faces: [[[0, 5, 0], [0, 5, 1], [1, 5, 1], [1, 5, 0]]] };

function parser(transforms: BmdTransform[] = []) {
  return {
    parseBmd: () => place as unknown as BmdModel,
    parseBmdHulls: ([first]: Uint8Array) => {
      if (first === 9) throw new Error('bad file');
      return [square];
    },
    transformBmd: (data: Uint8Array, transform: BmdTransform) => {
      transforms.push(transform);
      return data;
    },
  };
}

describe('readHulls', () => {
  it('draws faces that look outwards in the scene', () => {
    const { buildings: [{ triangles, edges, pose }] } = readHulls([{ id: 1, data: new Uint8Array([0]) }], parser());
    expect(pose).toEqual(place);
    expect(edges).toHaveLength(4 * 2 * 3);
    expect(triangles).toHaveLength(2 * 3 * 3);
    // The corners go around the normal (0, 1, 0) in the game, and the face has to look up in the scene too.
    for (let i = 0; i < triangles.length; i += 9) {
      const [ax, , az, bx, , bz, cx, , cz] = triangles.slice(i, i + 9);
      expect((bz - az) * (cx - ax) - (bx - ax) * (cz - az)).toBeGreaterThan(0);
    }
  });

  it('takes the collision of an edited building from the changed file', () => {
    const transforms: BmdTransform[] = [];
    const pose: BuildingPose = { pos: [1, 2, 3], dir: [1, 0, 0], up: [0, 1, 0], size: 1.5 };
    const { buildings } = readHulls([{ id: 1, data: new Uint8Array([0]), pose }], parser(transforms));
    expect(buildings[0].pose).toEqual(pose);
    expect(transforms).toEqual([{ pos: pose.pos, orientation: { dir: pose.dir, up: pose.up }, scale: 1.5 }]);
  });

  it('skips broken models', () => {
    const models = [9, 0].map((first, id) => ({ id, data: new Uint8Array([first]) }));
    const { buildings, errors } = readHulls(models, parser());
    expect(buildings.map(({ id }) => id)).toEqual([1]);
    expect(errors).toEqual(['#0: bad file']);
  });
});
