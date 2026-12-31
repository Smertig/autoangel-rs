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
    day: look, night: { ...look, ambient: 0xff000080, light: 0xff000040, fog: { ...look.fog, end: size * 4 } }, light_dir: [0, -0.6, 0.8], transition_ms: 1000, ...over,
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

  it('turns into the night from where it is, through the sunset, and back', () => {
    const light = new Daylight(THREE, [zone(0, 100)]);
    const { ambient, sunlight, night } = light.uniforms;
    const play = (seconds: number) => {
      for (let i = 0; i < Math.round(seconds * 10); i++) light.update([0, 0, -50], 0.1);
    };
    play(0.1);
    light.night = 1;
    play(0.5);
    expect(night.value).toBeCloseTo(0.5);
    expect(ambient.value.toArray().map((part) => Math.round(part * 255))).toEqual([64, 0, 64]);
    // Halfway the light of the sun is half that of the day and half the sunset.
    const day = 2 * 0x40 / 255;
    [(day + 1) / 2, (day + 0.5) / 2, day / 2].forEach((part, i) =>
      expect(sunlight.value.toArray()[i]).toBeCloseTo(part));
    expect(light.fog.end).toBeCloseTo(300);
    light.night = 0;
    play(0.2);
    expect(night.value).toBeCloseTo(0.3);
    light.night = 1;
    play(1);
    expect([night.value, light.active, light.fog.end]).toEqual([1, false, 400]);
    [0, 0, day].forEach((part, i) => expect(sunlight.value.toArray()[i]).toBeCloseTo(part));
  });

  it('mixes in the fog of newer clients while the zone changes', () => {
    const [plain, foggy] = [zone(0, 100), zone(200, 100, { transition_ms: 200 })];
    foggy.day.fog.density = 0.5;
    foggy.day.composite_fog = {
      bottom: 100, top: 300, density_up: 1, density_down: 2, color_down: 0xffff0000,
      opacity_up: 3, opacity_down: 4, horizon_power: 5, down_power: 6,
    };
    const light = new Daylight(THREE, [plain, foggy]);
    const fog = () => light.uniforms.zoneFog.value.map((part) => part.toArray());
    light.update([0, 0, -50], 0.016);
    expect(fog()).toEqual([[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    light.update([150, 0, -50], 0.1);
    expect(fog()[0]).toEqual([1, 0, 0, 0.5]);
    expect(fog().slice(1)).toEqual([[1, 2.5, 5, 6], [3, 4.5, 300, 0.0025]]);
    light.update([150, 0, -50], 0.1);
    expect(fog()).toEqual([[1, 0, 0, 1], [1, 2.5, 5, 6], [3, 4.5, 300, 0.0025]]);
    light.update([0, 0, -50], 0.1);
    expect(fog()[0]).toEqual([1, 0, 0, expect.closeTo(0.9)]);
  });

  it('turns into the night at once when motion is reduced', () => {
    const light = new Daylight(THREE, [zone(0, 100)], true);
    light.night = 1;
    light.update([0, 0, -50], 0.016);
    expect([light.uniforms.night.value, light.active]).toEqual([1, false]);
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
