import { lerp } from '../../gfx/util/math';
import type { LightningFields } from './path';

export type Noise = (x: number) => [number, number];

/** Two channels of smooth random values in [0, amplitude]. Mirrors the
 *  engine's `APerlinNoise1D` in its default turbulence mode. */
export function createNoise(ctrl: LightningFields['noise_ctrl'], rng: () => number): Noise {
  const len = Math.max(1, ctrl.buf_len);
  const channel = () => {
    const raw = Array.from({ length: len }, () => rng() * 2 - 1);
    return raw.map((v, i) => 0.25 * raw[(i + len - 1) % len] + 0.5 * v + 0.25 * raw[(i + 1) % len]);
  };
  const channels = [channel(), channel()];

  const octaves: { amplitude: number; waveLen: number; start: number }[] = [];
  let amplitude = 1;
  // Octaves stop once the integer wave length halves down to zero.
  let waveLen = Math.max(1, Math.abs(ctrl.wave_len));
  for (let i = 0; i < ctrl.octave_num && waveLen > 0; i++) {
    octaves.push({ amplitude, waveLen, start: Math.floor(rng() * 1023) });
    amplitude *= Math.abs(ctrl.persistence);
    waveLen = Math.floor(waveLen / 2);
  }
  const total = octaves.reduce((sum, o) => sum + o.amplitude, 0) || 1;

  const value = (values: number[], x: number) => {
    let sum = 0;
    for (const o of octaves) {
      const at = o.start + x / o.waveLen;
      const i = Math.floor(at);
      sum += o.amplitude * Math.abs(lerp(values[i % len], values[(i + 1) % len], at - i));
    }
    return sum / total * Math.abs(ctrl.amplitude);
  };
  return (x) => [value(channels[0], x), value(channels[1], x)];
}
