import type { Effect } from 'autoangel';
import { describe, expect, it } from 'vitest';
import { groupEffects } from '../effect-kinds';

const effect = (gfx_path: string, valid_time: number, x: number): Effect => ({
  gfx_path, valid_time, pos: [x, 2, 3], dir: [0, 0, 1], up: [0, 1, 0], scale: 1, speed: 1, alpha: 1,
  export_id: x, attenuation: true,
});

describe('groupEffects', () => {
  it('groups effects by file and by the time when they play', () => {
    const kinds = groupEffects([
      effect('Town\\Fire.gfx', 2, 1), effect('town\\fire.gfx', 0, 2), effect('lamp.gfx', 1, 3), effect('town/fire.gfx', 2, 4),
    ]);
    // The same coordinates as in the files of effects.
    expect(kinds.map(({ path, time, places }) => [path, time, places.map(({ id, pos }) => [id, pos])])).toEqual([
      ['town/fire.gfx', 2, [[1, [1, 2, 3]], [4, [4, 2, 3]]]], ['town/fire.gfx', 0, [[2, [2, 2, 3]]]], ['lamp.gfx', 1, [[3, [3, 2, 3]]]],
    ]);
  });
});
