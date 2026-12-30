import type { TreeModel } from 'autoangel';
import { describe, expect, it } from 'vitest';
import { buildTree, groupTrees } from '../tree-models';

describe('groupTrees', () => {
  it('joins kinds whose paths differ in case, mirrors Z and drops unused kinds', () => {
    const kind = (model_path: string) => ({ model_path, texture_path: 'Trees\\Leaves.dds' });
    const trees = groupTrees({
      tree_kinds: [kind('Trees\\Oak.spt'), kind('trees\\unused.spt'), kind('trees\\oak.spt')],
      trees: [{ kind: 0, pos: [1, 2, 3] }, { kind: 2, pos: [4, 5, 6] }],
    });
    expect(trees).toEqual([
      { model: 'trees/oak.spt', texture: 'trees/leaves.dds', positions: [[1, 2, -3], [4, 5, -6]] },
    ]);
  });
});

describe('buildTree', () => {
  const triangle = (at: number) => ({
    positions: new Float32Array([at, 0, 1, at, 1, 1, at, 0, 2]),
    normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
    uvs: new Float32Array([0, 0, 0, 1, 1, 0]),
    indices: new Uint16Array([0, 1, 2]),
  });
  const { barkTexture, bark, crown } = buildTree({
    barkTexture: 'Bark.tga',
    leafThrow: 0.25,
    leafFrequency: 0.5,
    branches: triangle(0),
    fronds: triangle(5),
    leaves: {
      centers: new Float32Array([7, 8, 9]),
      normals: new Float32Array([0, 1, 0]),
      corners: new Float32Array([-1, 1, 1, 1, 1, -1, -1, -1]),
      uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
      groups: new Uint16Array([2]),
    },
  } as unknown as TreeModel);

  it('mirrors branches and turns their triangles to face outside', () => {
    expect(barkTexture).toBe('Bark.tga');
    expect([...bark.positions]).toEqual([0, 0, -1, 0, 1, -1, 0, 0, -2]);
    expect(bark.normals[2]).toBe(-1);
    expect([...bark.indices]).toEqual([0, 2, 1]);
  });

  it('lets the wind turn leaves, all corners at once, but not fronds', () => {
    const [fronds, leaf] = [crown.rocking.slice(0, 9), crown.rocking.slice(9)];
    expect([...fronds]).toEqual(Array(9).fill(0));
    expect(leaf).toHaveLength(4 * 3);
    for (let i = 0; i < 12; i += 3) {
      expect(leaf[i]).toBe(leaf[0]);
      expect([leaf[i + 1], leaf[i + 2]]).toEqual([0.25, 0.5]);
    }
  });

  it('puts leaves after fronds, with all corners at the center', () => {
    expect([...crown.positions.slice(6)]).toEqual([5, 0, -2, ...Array(4).fill([7, 8, -9]).flat()]);
    expect([...crown.corners]).toEqual([0, 0, 0, 0, 0, 0, -1, 1, 1, 1, 1, -1, -1, -1]);
    expect([...crown.uvs.slice(6)]).toEqual([0, 0, 1, 0, 1, 1, 0, 1]);
    expect([...crown.indices]).toEqual([0, 1, 2, 3, 4, 5, 3, 5, 6]);
  });
});
