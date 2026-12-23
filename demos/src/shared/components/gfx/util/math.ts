export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}

/** Round + clamp to a single byte [0, 255]. Common helper for ARGB channel arithmetic. */
export function clamp8(x: number): number {
  return Math.max(0, Math.min(255, Math.round(x)));
}

export function cross(
  a: [number, number, number],
  b: [number, number, number],
): [number, number, number] {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function normalizeInPlace(v: [number, number, number]): void {
  const len = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1;
  v[0] /= len;
  v[1] /= len;
  v[2] /= len;
}

/** `v` turned by the unit quaternion `q`. */
export function rotate(q: Readonly<Quat>, v: readonly [number, number, number]): [number, number, number] {
  const [x, y, z, w] = q;
  const tx = 2 * (y * v[2] - z * v[1]);
  const ty = 2 * (z * v[0] - x * v[2]);
  const tz = 2 * (x * v[1] - y * v[0]);
  return [
    v[0] + w * tx + y * tz - z * ty,
    v[1] + w * ty + z * tx - x * tz,
    v[2] + w * tz + x * ty - y * tx,
  ];
}

export type Quat = [number, number, number, number];

export function slerp(a: Readonly<Quat>, b: Readonly<Quat>, t: number): Quat {
  let cos = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const sign = cos < 0 ? -1 : 1;
  cos *= sign;
  let ka = 1 - t, kb = t;
  if (cos < 0.9995) {
    const angle = Math.acos(cos);
    ka = Math.sin(ka * angle) / Math.sin(angle);
    kb = Math.sin(kb * angle) / Math.sin(angle);
  }
  kb *= sign;
  return [0, 1, 2, 3].map((i) => a[i] * ka + b[i] * kb) as Quat;
}
