import type { Zone } from 'autoangel';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Daylight, zonesAt } from '../zones';

type Side = [number, number, number];

function zone(x: number, size: number, over: Partial<Zone> = {}, light = 0xff404040): Zone {
  const look = {
    ambient: 0xff800000, light, sun_power: 2, sky_paths: [],
    fog: { start: size, end: size * 2, density: 0, color: 0xff0000ff },
  };
  return {
    is_default: true, pos: [x, 0, 50], half_size: [size, 100, 10], axes: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
    day: look, light_dir: [0, -0.6, 0.8], transition_ms: 1000, ...over,
  } as unknown as Zone;
}

describe('zonesAt', () => {
  const [wide, small, next] = [zone(0, 100), zone(0, 10, { is_default: false }), zone(200, 100)];
  const zones = [small, wide, next];

  it('prefers a zone that is not the default one, wherever it is in the list', () => {
    expect(zonesAt(zones, [5, 0, 50])).toEqual({ base: wide, shown: small });
    expect(zonesAt(zones, [50, 0, 50])).toEqual({ base: wide, shown: wide });
    expect(zonesAt(zones, [50, 0, 70])).toEqual({ base: undefined, shown: undefined });
  });

  it('takes the turn of the box into account', () => {
    const half = Math.SQRT1_2;
    const axes: [Side, Side, Side] = [[half, 0, half], [0, 1, 0], [-half, 0, half]];
    const turned = zone(0, 100, { axes });
    expect(zonesAt([turned], [60, 0, 110]).shown).toBe(turned);
    expect(zonesAt([turned], [-60, 0, 110]).shown).toBeUndefined();
  });
});

describe('Daylight', () => {
  it('starts with the zone of the camera and changes to another one in its time', () => {
    const light = new Daylight(THREE, [zone(0, 100), zone(200, 100, { transition_ms: 200 }, 0xff808080)]);
    light.update([0, 0, -50], 0.016);
    expect(light.active).toBe(false);
    expect(light.uniforms.sunlight.value.r).toBeCloseTo(2 * 0x40 / 255);
    // The scene has the game's Z negated.
    expect(light.uniforms.toSun.value.toArray()).toEqual([-0, 0.6, 0.8]);

    light.update([150, 0, -50], 0.1);
    expect(light.active).toBe(true);
    expect(light.uniforms.sunlight.value.r).toBeCloseTo(2 * 0x60 / 255);
    light.update([150, 0, -50], 0.1);
    expect(light.active).toBe(false);
    // The game has no light brighter than white.
    expect(light.uniforms.sunlight.value.r).toBe(1);
  });

  it('keeps the zone outside of all of them, and the direction of light inside a small one', () => {
    const small = zone(0, 10, { is_default: false, light_dir: [1, 0, 0], transition_ms: 0 });
    const light = new Daylight(THREE, [zone(0, 100), small]);
    light.update([5, 0, -50], 0.016);
    expect(light.fog).toEqual({ start: 10, end: 20 });
    expect(light.uniforms.toSun.value.y).toBe(0.6);
    light.update([5, 0, 500], 0.016);
    expect(light.fog).toEqual({ start: 10, end: 20 });
  });

  it('has some light on a map without zones', () => {
    const light = new Daylight(THREE, []);
    light.update([0, 0, 0], 0.016);
    expect(light.zone).toBeNull();
    expect(light.uniforms.ambient.value.r).toBeGreaterThan(0);
  });
});
