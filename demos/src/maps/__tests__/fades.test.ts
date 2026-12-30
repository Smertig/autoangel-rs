import { expect, it } from 'vitest';
import { Fades } from '../fades';

it('fades gradually even when the first frame comes after a long pause', () => {
  const fades = new Fades(false);
  const uniform = { value: 0 };
  fades.start(uniform);
  fades.update(60);
  expect(uniform.value).toBeLessThan(0.1);
  expect(fades.active).toBe(true);
  for (let i = 0; i < 40; i++) fades.update(0.05);
  expect(uniform.value).toBe(1);
  expect(fades.active).toBe(false);
});

it('shows textures at once when motion is reduced', () => {
  const uniform = { value: 0 };
  const fades = new Fades(true);
  fades.start(uniform);
  expect(uniform.value).toBe(1);
  expect(fades.active).toBe(false);
});
