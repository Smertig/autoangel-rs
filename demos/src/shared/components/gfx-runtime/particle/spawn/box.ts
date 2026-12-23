import { EMIT_AXIS, sampleConeDirection } from './cone';
import { buildBirth } from './index';
import type { ParticleInstance, SimConfig } from '../simulation';

/** Mirrors A3DBoxEmitter: a point inside the box or on its faces. */
export function spawnBox(cfg: SimConfig, rng: () => number): ParticleInstance {
  if (cfg.shape.kind !== 'box') throw new Error('spawnBox called with non-box config');
  const { halfSize: [ax, ay, az], isSurface } = cfg.shape;
  const symmetric = () => rng() * 2 - 1;
  const side = () => (rng() < 0.5 ? -1 : 1);
  let x: number, y: number, z: number;
  if (isSurface) {
    const areaZ = ax * ay, areaX = ay * az, areaY = az * ax;
    const pick = rng() * (areaZ + areaX + areaY);
    // Engine quirk: the areas aren't summed up, so the X faces get fewer
    // particles than their share, or none.
    if (pick < areaZ) { z = side(); x = symmetric(); y = symmetric(); }
    else if (pick < areaX) { x = side(); y = symmetric(); z = symmetric(); }
    else { y = side(); x = symmetric(); z = symmetric(); }
  } else {
    x = symmetric(); y = symmetric(); z = symmetric();
  }
  const [dx, dy, dz] = sampleConeDirection(EMIT_AXIS, cfg.angle, rng);
  return { px: x * ax, py: y * ay, pz: z * az, dx, dy, dz, ...buildBirth(cfg, rng) };
}
