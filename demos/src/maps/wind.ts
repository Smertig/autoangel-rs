/** Numbers in the random sequence of the noise. It repeats after them. */
const LENGTH = 256;
const OCTAVES = 8;
/** The time since the last frame is long when nothing moved before. */
const MAX_STEP = 0.1;

/** The game's Perlin noise, with the settings common to all its winds: values from 0 to 1. */
export class Noise {
  private readonly values: number[];
  private readonly octaves: { start: number; wavelength: number; amplitude: number }[];

  /** `persistence` is the amplitude of each octave relative to the one before. */
  constructor(persistence: number) {
    let seed = 0x12345;
    const random = () => (seed = (16807 * seed) % 2147483647);
    const raw = Array.from({ length: LENGTH }, () => ((random() % 2001) - 1000) / 1000);
    this.values = raw.map((value, i) =>
      0.25 * raw[(i + LENGTH - 1) % LENGTH] + 0.5 * value + 0.25 * raw[(i + 1) % LENGTH]);
    // The game makes two more sequences, for noise in 3D.
    for (let i = 0; i < 2 * LENGTH; i++) random();
    const total = Array.from({ length: OCTAVES }, (_, i) => persistence ** i).reduce((sum, a) => sum + a);
    this.octaves = Array.from({ length: OCTAVES }, (_, i) => ({
      start: random() % 1023, wavelength: LENGTH / 2 ** i, amplitude: persistence ** i / total,
    }));
  }

  at(x: number): number {
    let sum = 0;
    for (const { start, wavelength, amplitude } of this.octaves) {
      const place = start + x / wavelength;
      const index = Math.floor(place);
      const from = this.values[index % LENGTH];
      const to = this.values[(index + 1) % LENGTH];
      sum += amplitude * Math.abs(from + (to - from) * (place - index));
    }
    return sum;
  }
}

/** Wind that turns leaves of trees as in the game, in the plane of the screen. */
export class TreeWind {
  readonly uniforms = {
    /** Leaves turn by up to this angle multiplied by their throw, in radians. */
    windThrow: { value: 0 },
    /** Phase of leaves whose frequency is 1. */
    windPhase: { value: 0 },
  };
  private readonly noise = new Noise(0.999);
  private time = 0;

  advance(seconds: number): void {
    const step = Math.min(MAX_STEP, seconds);
    const { windThrow, windPhase } = this.uniforms;
    this.time += step;
    const strength = this.noise.at(this.time);
    windThrow.value = Math.PI * strength;
    windPhase.value += 8 * strength * step;
  }
}

/** Tufts of grass repeat the movement of one spring, up to this many frames later. */
export const SWAY_FRAMES = 80;

/** Wind that sways grass as in the game: noise pushes a spring. */
export class GrassWind {
  /** Where the spring was in the last frames, the newest last, in meters along the wind. */
  readonly sway = { value: new Float32Array(SWAY_FRAMES) };
  private readonly noise = new Noise(0.95);
  private time = 0;
  private position = 0;
  private velocity = 0;

  advance(seconds: number): void {
    const step = Math.min(MAX_STEP, seconds);
    this.time += step;
    const force = this.noise.at(this.time * 20);
    const pull = force - 2 * (this.position + this.velocity * step) - 0.1 * this.velocity;
    // The mass is 0.1. The game takes the average of the velocities before and after.
    this.velocity += (pull / 0.1) * step / 2;
    this.position += this.velocity * step;
    const { value } = this.sway;
    value.copyWithin(0, 1);
    value[SWAY_FRAMES - 1] = this.position;
  }
}
