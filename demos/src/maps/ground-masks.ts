import type { GroundData } from './worker-protocol';

/** Put square one-channel masks of equal size into the channels of RGBA images. */
export function packMasks(masks: Uint8Array[]): Pick<GroundData, 'maskSize' | 'masks'> {
  const pixels = masks[0]?.length ?? 0;
  const images: GroundData['masks'] = [];
  masks.forEach((mask, i) => {
    if (mask.length !== pixels) throw new Error('Ground masks have different sizes');
    if (i % 4 === 0) images.push(new Uint8Array(pixels * 4));
    const image = images[images.length - 1];
    for (let p = 0, out = i % 4; p < pixels; p++, out += 4) image[out] = mask[p];
  });
  return { maskSize: Math.sqrt(pixels), masks: images };
}
