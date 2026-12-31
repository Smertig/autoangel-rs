import type * as ThreeModule from 'three';
import type { Zone } from 'autoangel';
import type { Vec3 } from './worker-protocol';

/** Light of the current zone, for materials. Colors are in the space of the screen, as the game computes with them. */
export interface LightUniforms {
  ambient: ThreeModule.IUniform<ThreeModule.Color>;
  sunlight: ThreeModule.IUniform<ThreeModule.Color>;
  /** Towards the sun in scene space; zero when it doesn't shine. */
  toSun: ThreeModule.IUniform<ThreeModule.Vector3>;
  haze: ThreeModule.IUniform<ThreeModule.Color>;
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

/** Everything that changes gradually: three colors, then where the fog starts and ends. */
function dayValues({ day }: Zone): number[] {
  return [
    ...rgb(day.ambient), ...rgb(day.light).map((part) => part * day.sun_power), ...rgb(day.fog.color),
    day.fog.start, Math.max(day.fog.start + 1, day.fog.end),
  ];
}

/** Light and fog around the camera: each zone of a map has its own, and they change gradually. */
export class Daylight {
  readonly uniforms: LightUniforms;
  fog = { start: 0, end: 1 };
  /** The last one that the camera was in. */
  zone: Zone | null = null;
  private values: number[] = [];
  private change: { from: number[]; to: number[]; done: number } | null = null;

  constructor(THREE: typeof ThreeModule, private readonly zones: Zone[]) {
    this.uniforms = {
      ambient: { value: new THREE.Color(0.55, 0.55, 0.55) },
      sunlight: { value: new THREE.Color(0.7, 0.7, 0.65) },
      toSun: { value: new THREE.Vector3(-0.64, 0.78, -0.42).normalize() },
      haze: { value: new THREE.Color(0.66, 0.77, 0.84) },
    };
  }

  get active(): boolean {
    return this.change !== null;
  }

  /** `eye` is in scene space. Called before each frame. */
  update([x, y, z]: Vec3, seconds: number): void {
    let { base, shown } = zonesAt(this.zones, [x, y, -z]);
    // Outside of all zones the game keeps the last one.
    if (!this.zone) base ??= shown ??= this.zones[0];
    // The game takes the direction of light only from default zones.
    if (base) this.uniforms.toSun.value.set(-base.light_dir[0], -base.light_dir[1], base.light_dir[2]);
    if (shown && shown !== this.zone) {
      const to = dayValues(shown);
      if (this.zone) this.change = { from: this.values, to, done: 0 };
      else this.apply(to);
      this.zone = shown;
    }
    if (!this.change) return;
    const { from, to } = this.change;
    // The time since the last frame is long when nothing moved before.
    const done = this.change.done += Math.min(0.1, seconds) * 1000 / Math.max(1, this.zone!.transition_ms);
    this.apply(done < 1 ? from.map((value, i) => value + (to[i] - value) * done) : to);
    if (done >= 1) this.change = null;
  }

  private apply(values: number[]): void {
    this.values = values;
    const { ambient, sunlight, haze } = this.uniforms;
    // The game keeps the light of the sun as a color, whatever its power is.
    const colors = values.slice(0, 9).map((part) => Math.min(1, part));
    [ambient, sunlight, haze].forEach(({ value }, i) => value.fromArray(colors, i * 3));
    this.fog = { start: values[9], end: values[10] };
  }
}
