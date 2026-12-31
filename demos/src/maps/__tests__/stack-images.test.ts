import { describe, expect, it } from 'vitest';
import { stackImages } from '../stack-images';

function image(height: number, ...pixels: number[]): Uint8Array {
  const data = new Uint8Array(128 + pixels.length);
  new DataView(data.buffer).setUint32(12, height, true);
  data.set(pixels, 128);
  return data;
}

describe('stackImages', () => {
  it('puts one image below the other', () => {
    expect(stackImages(image(300, 1, 2), image(300, 3, 4))).toEqual(image(600, 1, 2, 3, 4));
  });

  it('refuses images of different sizes', () => {
    expect(() => stackImages(image(4, 1), image(8, 2, 3))).toThrow('different');
  });
});
