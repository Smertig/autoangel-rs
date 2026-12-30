import { describe, expect, it } from 'vitest';
import { packMasks } from '../ground-masks';

describe('packMasks', () => {
  it('puts each mask into its own channel, four per image', () => {
    const masks = [1, 2, 3, 4, 5].map((v) => new Uint8Array([v, v * 10, 0, 0]));
    const { maskSize, masks: images } = packMasks(masks);
    expect(maskSize).toBe(2);
    expect(images.map((image) => [...image.slice(0, 8)])).toEqual([
      [1, 2, 3, 4, 10, 20, 30, 40],
      [5, 0, 0, 0, 50, 0, 0, 0],
    ]);
  });

  it('returns no images for ground of one layer', () => {
    expect(packMasks([])).toEqual({ maskSize: 0, masks: [] });
  });
});
