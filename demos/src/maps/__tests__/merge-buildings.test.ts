import type { BmdModel } from 'autoangel';
import { describe, expect, it } from 'vitest';
import { mergeBuildings } from '../merge-buildings';

const mesh = (texture_map: string, color = [1, 1, 1, 1]) => ({
  color,
  texture_map,
  positions: [[0, 0, 0], [1, 0, 0], [0, 0, 1]],
  normals: [[0, 1, 0], [0, 1, 0], [0, 1, 0]],
  uvs: [[0, 0], [1, 0], [0, 1]],
  day_colors: [0xff102030, 0xff405060, 0xff708090],
  night_colors: [0xff010203, 0xff040506, 0xff070809],
  indices: [0, 1, 2],
});
const model = (over: object) => ({
  scale: [2, 2, 2], dir: [0, 0, 1], up: [0, 1, 0], pos: [10, 20, 30],
  collide_only: false, meshes: [mesh('Buildings\\A.dds')], ...over,
});
const merge = (...models: object[]) =>
  mergeBuildings(
    models.map((_, id) => ({ id, data: new Uint8Array([id]) })),
    ([id]) => {
      if ('broken' in models[id]) throw new Error('bad file');
      return models[id] as unknown as BmdModel;
    },
  );

describe('mergeBuildings', () => {
  it('bakes the placement and mirrors Z, turning triangles to face outside', () => {
    const { parts, boxes } = merge(model({}));
    expect([...parts[0].positions]).toEqual([10, 20, -30, 12, 20, -30, 10, 20, -32]);
    expect([...parts[0].indices]).toEqual([0, 2, 1]);
    expect(boxes).toEqual([{ id: 0, min: [10, 20, -32], max: [12, 20, -30], pose: { pos: [10, 20, 30], dir: [0, 0, 1], up: [0, 1, 0] }, middle: [1, 0, 1] }]);
  });

  it('turns the model to its direction', () => {
    const { parts } = merge(model({ dir: [1, 0, 0], scale: [1, 1, 1], pos: [0, 0, 0] }));
    // Forward becomes the game's +X, and right becomes its -Z.
    expect([...parts[0].positions].map((v) => v + 0)).toEqual([0, 0, 0, 0, 0, 1, 1, 0, 0]);
  });

  it('puts an edited building where it was moved to', () => {
    const pose = { pos: [1, 2, 3], dir: [1, 0, 0], up: [0, 1, 0] } as const;
    const { boxes } = mergeBuildings(
      [{ id: 5, data: new Uint8Array(), pose: { pos: [...pose.pos], dir: [...pose.dir], up: [...pose.up] } }],
      () => model({ scale: [1, 1, 1] }) as unknown as BmdModel,
    );
    // The middle doesn't depend on the pose.
    expect(boxes).toEqual([{ id: 5, min: [1, 2, -3], max: [2, 2, -2], pose, middle: [0.5, 0, 0.5] }]);
  });

  it('joins meshes by texture and remembers whose triangles they are', () => {
    const { parts } = merge(model({}), model({ meshes: [mesh('buildings/a.dds'), mesh('b.dds')] }));
    expect(parts).toHaveLength(2);
    expect(parts[0].owners).toEqual([{ firstTriangle: 0, id: 0 }, { firstTriangle: 1, id: 1 }]);
    expect([...parts[0].indices]).toEqual([0, 2, 1, 3, 5, 4]);
    const light = [0x10, 0x20, 0x30, 0x40, 0x50, 0x60, 0x70, 0x80, 0x90];
    expect([...parts[0].colors]).toEqual([...light, ...light]);
    const dark = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    expect([...parts[0].nightColors]).toEqual([...dark, ...dark]);
  });

  it('multiplies light by the color of the mesh', () => {
    const { parts } = merge(model({ meshes: [mesh('a.dds', [0.5, 1, 0.25, 1]), mesh('b.dds', [1, 1, 2, 1])] }));
    expect([...parts[0].colors]).toEqual([0x08, 0x20, 0x0c, 0x20, 0x50, 0x18, 0x38, 0x80, 0x24]);
    const colors = [...parts[1].colors].map((channel) => Math.round(channel * 255));
    expect(colors).toEqual([0x10, 0x20, 0x60, 0x40, 0x50, 0xc0, 0x70, 0x80, 0x120]);
  });

  it('skips collision models and reports broken ones', () => {
    const { parts, errors } = merge(model({ collide_only: true }), { broken: true });
    expect(parts).toEqual([]);
    expect(errors).toEqual(['#1: bad file']);
  });
});
