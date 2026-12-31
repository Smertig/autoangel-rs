import type * as ThreeModule from 'three';
import type { Zone, ZoneLook } from 'autoangel';
import type { Vec3 } from './worker-protocol';

/** Light of the current zone, for materials. Colors are in the space of the screen, as the game computes with them. */
export interface LightUniforms {
  ambient: ThreeModule.IUniform<ThreeModule.Color>;
  sunlight: ThreeModule.IUniform<ThreeModule.Color>;
  /** Towards the sun in scene space; zero when it doesn't shine. */
  toSun: ThreeModule.IUniform<ThreeModule.Vector3>;
  haze: ThreeModule.IUniform<ThreeModule.Color>;
  /** From 0 by day to 1 at night. What is baked for both is blended by it. */
  night: ThreeModule.IUniform<number>;
  /** Fog of newer clients; `zone-fog.ts` tells what is where. */
  zoneFog: ThreeModule.IUniform<ThreeModule.Vector4[]>;
}

/** Zones around a point in the game's coordinates: the default one and the one that the game shows. */
export function zonesAt(zones: Zone[], point: Vec3): { base?: Zone; shown?: Zone } {
  const around = zones.filter(({ pos, half_size, axes }) => axes.every((axis, k) =>
    Math.abs(axis.reduce((sum, a, i) => sum + a * (point[i] - pos[i]), 0)) <= half_size[k]));
  const base = around.filter((zone) => zone.is_default).at(-1);
  return { base, shown: around.filter((zone) => !zone.is_default).at(-1) ?? base };
}

function rgb(color: number): Vec3 {
  return [16, 8, 0].map((shift) => ((color >> shift) & 255) / 255) as Vec3;
}

/** What the light of the sun turns into while it sets. */
const SUNSET: Vec3 = [1, 0.5, 0];

/** Values of `zoneFog`. The game adds the halves itself. */
function compositeFogValues({ fog, composite_fog: more }: ZoneLook): number[] {
  if (!more) return Array(12).fill(0);
  return [
    ...rgb(more.color_down), 1,
    more.density_up, more.density_down + 0.5, more.horizon_power, more.down_power,
    more.opacity_up, more.opacity_down + 0.5,
    more.top, more.top > more.bottom ? fog.density / (more.top - more.bottom) : 0,
  ];
}

/** Where `zoneFog` starts in the values of a look, and where the share of that fog is. */
const FOG_VALUES = 11;
const FOG_SHARE = FOG_VALUES + 3;

/** Without that fog a look takes it from the other one, for only its share to change between them. */
function withFogOf(look: number[], other: number[]): number[] {
  if (look[FOG_SHARE] > 0) return look;
  return other.map((value, i) => (i < FOG_VALUES ? look[i] : i === FOG_SHARE ? 0 : value));
}

function withFogsOf(values: Values, { day, night }: Values): Values {
  return { day: withFogOf(values.day, day), night: withFogOf(values.night, night) };
}

/** Three colors, then where the fog starts and ends, then `zoneFog`. */
function lookValues(look: ZoneLook): number[] {
  const { ambient, light, sun_power: power, fog } = look;
  return [
    ...rgb(ambient), ...rgb(light).map((part) => part * power), ...rgb(fog.color),
    fog.start, Math.max(fog.start + 1, fog.end),
    ...compositeFogValues(look),
  ];
}

/** The game keeps the light of the sun as a color, whatever its power is. */
function cap(color: number[]): number[] {
  return color.map((part) => Math.min(1, part));
}

function mix(from: number[], to: number[], share: number): number[] {
  return from.map((value, i) => value + (to[i] - value) * share);
}

interface Values {
  day: number[];
  night: number[];
}

/** Light and fog around the camera: each zone of a map has its own, and they change gradually. */
export class Daylight {
  readonly uniforms: LightUniforms;
  fog = { start: 0, end: 1 };
  /** The last one that the camera was in. */
  zone: Zone | null = null;
  /** From 0 by day to 1 at night; the light gets there in the time in which zones change. */
  night = 0;
  private values: Values | null = null;
  private change: { from: Values; to: Values; done: number } | null = null;

  constructor(
    THREE: typeof ThreeModule,
    private readonly zones: Zone[],
    /** Whether the night comes at once. */
    private readonly instant = false,
  ) {
    this.uniforms = {
      ambient: { value: new THREE.Color(0.55, 0.55, 0.55) },
      sunlight: { value: new THREE.Color(0.7, 0.7, 0.65) },
      toSun: { value: new THREE.Vector3(-0.64, 0.78, -0.42).normalize() },
      haze: { value: new THREE.Color(0.66, 0.77, 0.84) },
      night: { value: 0 },
      zoneFog: { value: [0, 1, 2].map(() => new THREE.Vector4()) },
    };
  }

  get active(): boolean {
    return this.change !== null || this.uniforms.night.value !== this.night;
  }

  /** `eye` is in scene space. Called before each frame. */
  update([x, y, z]: Vec3, seconds: number): void {
    let { base, shown } = zonesAt(this.zones, [x, y, -z]);
    // Outside of all zones the game keeps the last one.
    if (!this.zone) base ??= shown ??= this.zones[0];
    // The game takes the direction of light only from default zones.
    if (base) this.uniforms.toSun.value.set(-base.light_dir[0], -base.light_dir[1], base.light_dir[2]);
    if (shown && shown !== this.zone) {
      const to = { day: lookValues(shown.day), night: lookValues(shown.night) };
      const from = this.values;
      if (from) this.change = { from: withFogsOf(from, to), to: withFogsOf(to, from), done: 0 };
      else this.values = to;
      this.zone = shown;
    }
    // The time since the last frame is long when nothing moved before.
    const step = Math.min(0.1, seconds) * 1000 / Math.max(1, this.zone?.transition_ms ?? 0);
    const { night } = this.uniforms;
    const left = this.night - night.value;
    night.value += this.instant ? left : Math.max(-step, Math.min(step, left));
    if (this.change) {
      const { from, to } = this.change;
      const done = this.change.done = Math.min(1, this.change.done + step);
      this.values = { day: mix(from.day, to.day, done), night: mix(from.night, to.night, done) };
      if (done === 1) this.change = null;
    }
    if (this.values) this.apply(this.values, night.value);
  }

  private apply({ day, night }: Values, share: number): void {
    const { ambient, sunlight, haze, zoneFog } = this.uniforms;
    const values = mix(day, night, share);
    // As in the game: the sun sets until the middle of the change, then its light turns into the moon's.
    const sun = cap(mix(day.slice(3, 6), SUNSET, share));
    values.splice(3, 3, ...mix(sun, cap(night.slice(3, 6)), Math.max(0, share * 2 - 1)));
    [ambient, sunlight, haze].forEach(({ value }, i) => value.fromArray(values, i * 3));
    this.fog = { start: values[9], end: values[10] };
    zoneFog.value.forEach((part, i) => part.fromArray(values, FOG_VALUES + i * 4));
  }
}
