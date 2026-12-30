// @vitest-environment jsdom
import { beforeAll, expect, it } from 'vitest';
import type { AutoangelModule } from '../../../../../types/autoangel';
import { loadThreeTexture } from '../texture';
import { ensureThree } from '../three';

beforeAll(() => ensureThree());

it('keeps the color of pixels with zero alpha', async () => {
  const pixels = new Uint8Array([90, 60, 30, 0, 10, 20, 30, 255]);
  const wasm = { decodeDds: () => ({ width: 2, height: 1, intoRgba: () => pixels }) } as unknown as AutoangelModule;
  const texture = await loadThreeTexture(wasm, new Uint8Array(), 'ground.dds');
  expect([...texture.image.data]).toEqual([...pixels]);
  expect(texture._hasAlpha).toBe(true);
});
