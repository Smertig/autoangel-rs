import type { AnimatedModel } from 'autoangel';
import { describe, expect, it } from 'vitest';
import { groupModels } from '../model-kinds';

const model = (model_path: string, action: string, x: number): AnimatedModel => ({
  export_id: x, model_path, action, pos: [x, 2, 3], dir: [0, 0, 1], up: [0, 1, 0], scale: x,
});

describe('groupModels', () => {
  it('groups models by file and action', () => {
    const kinds = groupModels({
      animated_models: [
        model('Models\\Horse.ecm', 'rest', 1), model('models\\horse.ecm', 'rest', 2), model('models\\horse.ecm', 'run', 3),
      ],
    });
    expect(kinds.map(({ path, action, places }) => [path, action, places.map(({ pos }) => pos[0])])).toEqual([
      ['models/horse.ecm', 'rest', [1, 2]], ['models/horse.ecm', 'run', [3]],
    ]);
    expect(kinds[0].places[1].scale).toBe(2);
  });
});
