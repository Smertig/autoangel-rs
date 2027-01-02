import type { AnimatedModel } from 'autoangel';
import { describe, expect, it } from 'vitest';
import {
  countChanges, createModel, currentModels, directionOf, heading, modelsToWrite, newId, rotationOf, turnTo, type MapStep,
} from '../types';

const model = (export_id: number, x = 0): AnimatedModel => ({
  export_id, model_path: 'models\\lion.ecm', action: '', pos: [x, 2, 3], dir: [0, 0, 1], up: [0, 1, 0], scale: 1,
});
const step = (id: number, after: AnimatedModel | null): MapStep => ({ at: 0, title: '', changes: [{ id, model: after }] });
const original = [model(5), model(6)];
const steps = [step(-1, model(-1)), step(5, model(5, 10)), step(6, null), step(-1, null)];

describe('steps of the map', () => {
  it('apply only while in effect', () => {
    const after = (position: number) =>
      currentModels(original, { steps, position }).map(({ export_id, pos }) => [export_id, pos[0]]);
    expect(after(0)).toEqual([[5, 0], [6, 0]]);
    expect(after(2)).toEqual([[5, 10], [6, 0], [-1, 0]]);
    expect(after(4)).toEqual([[5, 10]]);
  });

  it('count a model once, and a deleted new one not at all', () => {
    expect([0, 1, 2, 3, 4].map((position) => countChanges({ steps, position }))).toEqual([0, 1, 2, 3, 2]);
  });

  it('give new models IDs of their own, which the library replaces', () => {
    expect(newId({ steps, position: 0 })).toBe(-1);
    expect(newId({ steps, position: 4 })).toBe(-2);
    expect(modelsToWrite([model(5), model(-2)]).map((m) => m.export_id)).toEqual([5, 0]);
  });
});

describe('placing', () => {
  it('turns a new model to the camera', () => {
    // North is where the game's Z grows and the scene's Z falls.
    const placed = createModel(-1, 'models/npc/lion.ecm', 'stand', [10, 1, 20], [110, 50, 20]);
    expect(placed).toMatchObject({ model_path: 'models\\npc\\lion.ecm', action: 'stand', pos: [10, 1, -20], dir: [1, 0, 0] });
    expect(heading(placed)).toBe(90);
  });

  it.each([
    ['upright', [0, 0, 1], [0, 1, 0]],
    ['leaning', [0, -0.6, 0.8], [0, 0.8, 0.6]],
    ['looking up', [0, 1, 0], [0, 0, -1]],
  ] as const)('turns a model that is %s and keeps its lean', (_, dir, up) => {
    const turned = turnTo<AnimatedModel>({ ...model(1), dir: [...dir], up: [...up] }, 270);
    expect(heading(turned)).toBe(270);
    expect([turned.dir[1], turned.up[1]]).toEqual([dir[1], up[1]]);
    expect(Math.hypot(...turned.dir)).toBeCloseTo(1);
    expect(turned.dir.reduce((sum, v, k) => sum + v * turned.up[k], 0)).toBeCloseTo(0);
  });

  it.each([
    [[30, 0, 0]], [[0, 200, 0]], [[0, 0, -170]], [[-60, 75, 120]], [[90, 40, 0]], [[-90, 40, 0]], [[89.99, 0, 90]],
  ] as [[number, number, number]][])('gives back the rotation by %j', (degrees) => {
    rotationOf(directionOf(degrees)).forEach((v, i) => expect(v).toBeCloseTo(degrees[i]));
  });

  it('tilts forward around X and to the left around Z, as Unity does', () => {
    expect(directionOf([30, 0, 0]).dir[1]).toBeCloseTo(-0.5);
    expect(directionOf([0, 0, 30]).up[0]).toBeCloseTo(-0.5);
  });
});
