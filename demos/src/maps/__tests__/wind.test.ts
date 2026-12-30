import { describe, expect, it } from 'vitest';
import { GrassWind, Noise, SWAY_FRAMES, TreeWind } from '../wind';

// All expected values were printed by the game's own classes.
describe('Noise', () => {
  it.each([
    [0, 0.396852, 0.386194], [1, 0.390042, 0.378417], [10.5, 0.407159, 0.401257],
    [1000.25, 0.241831, 0.254934], [70000, 0.245533, 0.238551],
  ])('is the same as in the game at %d', (x, grass, trees) => {
    expect(new Noise(0.95).at(x)).toBeCloseTo(grass, 5);
    expect(new Noise(0.999).at(x)).toBeCloseTo(trees, 5);
  });
});

describe('TreeWind', () => {
  it('follows the noise of the game', () => {
    const wind = new TreeWind();
    const { windThrow, windPhase } = wind.uniforms;
    for (let frame = 0; frame < 100; frame++) wind.advance(0.01);
    expect(windThrow.value).toBeCloseTo(Math.PI * 0.378417, 4);
    // The noise goes down from 0.386 to 0.378 in this second.
    expect(windPhase.value).toBeGreaterThan(8 * 0.378);
    expect(windPhase.value).toBeLessThan(8 * 0.387);
  });
});

describe('GrassWind', () => {
  it('moves as in the game', () => {
    const wind = new GrassWind();
    const positions = [0];
    for (let frame = 1; frame <= 1000; frame++) {
      wind.advance(0.016);
      positions.push(wind.sway.value[SWAY_FRAMES - 1]);
    }
    expect(positions[1]).toBeCloseTo(0.000505, 5);
    expect(positions[60]).toBeCloseTo(0.335981, 4);
    expect(positions[300]).toBeCloseTo(0.167212, 4);
    expect(positions[1000]).toBeCloseTo(0.101385, 4);
    // The rest of the history follows.
    expect(wind.sway.value[0]).toBeCloseTo(positions[1000 - 79], 5);
  });

  it('stays calm after a long pause and at a low frame rate', () => {
    const wind = new GrassWind();
    wind.advance(3600);
    for (let frame = 0; frame < 1000; frame++) wind.advance(0.1);
    for (const position of wind.sway.value) expect(Math.abs(position)).toBeLessThan(0.5);
  });
});
