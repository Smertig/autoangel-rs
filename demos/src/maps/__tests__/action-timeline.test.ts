import { describe, expect, it } from 'vitest';
import { type ActionStep, actionAt } from '../action-timeline';

const attack = { duration: 1 };
const stand = { duration: 2 };
const pose = { duration: 0 };
const at = (steps: ActionStep<{ duration: number }>[], loops: number, time: number) => {
  const { clip, ...moment } = actionAt(steps, loops, time);
  return { clip: clip === attack ? 'attack' : clip === stand ? 'stand' : 'pose', ...moment };
};

describe('actionAt', () => {
  it('plays the clips in a row and starts over', () => {
    const steps = [{ clip: attack, loops: 1 }, { clip: stand, loops: 3 }];
    expect(at(steps, -1, 0.5)).toEqual({ clip: 'attack', seconds: 0.5, round: 0, step: 0, loop: 0, stepStart: 0, ended: false });
    expect(at(steps, -1, 5.5)).toEqual({ clip: 'stand', seconds: 0.5, round: 0, step: 1, loop: 2, stepStart: 1, ended: false });
    expect(at(steps, -1, 14.25)).toEqual({ clip: 'attack', seconds: 0.25, round: 2, step: 0, loop: 0, stepStart: 0, ended: false });
  });

  it('never leaves an endless clip', () => {
    const steps = [{ clip: attack, loops: 1 }, { clip: stand, loops: -1 }];
    expect(at(steps, 1, 1000)).toMatchObject({ clip: 'stand', seconds: 1, round: 0, ended: false });
  });

  it('holds the last frame after the last loop', () => {
    const steps = [{ clip: attack, loops: 1 }, { clip: stand, loops: 2 }];
    expect(at(steps, 2, 9.5)).toMatchObject({ clip: 'stand', seconds: 1.5, round: 1, ended: false });
    expect(at(steps, 2, 100)).toMatchObject({ clip: 'stand', seconds: 2, round: 1, loop: 1, ended: true });
  });

  it.each([[1, 1], [-1, 1], [1, -1], [-1, -1]])('stops at once without any length, %i rounds of %i loops', (rounds, loops) => {
    for (const time of [0, 5]) {
      expect(at([{ clip: pose, loops }], rounds, time))
        .toEqual({ clip: 'pose', seconds: 0, round: 0, step: 0, loop: 0, stepStart: 0, ended: true });
    }
  });

  it('passes a clip without length by, or stays in it when it is endless', () => {
    const [short, long] = [{ clip: pose, loops: 2 }, { clip: attack, loops: 1 }];
    expect(at([short, long], -1, 1.25)).toMatchObject({ clip: 'attack', seconds: 0.25, round: 1, step: 1, stepStart: 0 });
    expect(at([long, short], 1, 3)).toMatchObject({ clip: 'pose', seconds: 0, loop: 0, stepStart: 1, ended: true });
    expect(at([long, { clip: pose, loops: -1 }], -1, 3)).toMatchObject({ clip: 'pose', seconds: 0, round: 0, ended: true });
  });
});
