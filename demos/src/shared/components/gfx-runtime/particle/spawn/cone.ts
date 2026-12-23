// Pure spawn math for the Point emitter. Factored out of the simulation
// loop so it's independently testable in jsdom (three.js isn't).

import { cross, normalizeInPlace } from '../../../gfx/util/math';

/**
 * Axis of the emission cone in emitter space (engine `GenDirection` uses
 * `_unit_z`). `ParIniDir` is the particle's own orientation, not this axis.
 */
export const EMIT_AXIS: [number, number, number] = [0, 0, 1];

/**
 * Sample a direction vector inside a cone of half-angle `halfAngle`
 * around `axis`. `rng` must return values in [0, 1). Returns a unit
 * vector; if `halfAngle` is 0 returns a copy of `axis`.
 *
 * Uniform distribution over polar angle [0, halfAngle] — matches the
 * engine's `A3DParticleEmitter::GenDirection` behavior which uses
 * `_UnitRandom() * m_fAngle` (uniform in polar, not solid-angle
 * weighted).
 */
export function sampleConeDirection(
  axis: [number, number, number],
  halfAngle: number,
  rng: () => number,
): [number, number, number] {
  if (halfAngle === 0) return [...axis];

  // Build an orthonormal basis around axis. Pick a seed "up" that isn't
  // (near-)parallel to axis so `cross` produces a well-conditioned tangent.
  const up: [number, number, number] =
    Math.abs(axis[1]) > 0.99 ? [1, 0, 0] : [0, 1, 0];
  const x = cross(up, axis);
  normalizeInPlace(x);
  const y = cross(axis, x);

  const polar = rng() * halfAngle;
  const azimuth = rng() * 2 * Math.PI;
  const sinP = Math.sin(polar);
  const cosP = Math.cos(polar);
  const ax = sinP * Math.cos(azimuth);
  const ay = sinP * Math.sin(azimuth);
  const az = cosP;

  return [
    x[0] * ax + y[0] * ay + axis[0] * az,
    x[1] * ax + y[1] * ay + axis[1] * az,
    x[2] * ax + y[2] * ay + axis[2] * az,
  ];
}
