const DDS_HEADER = 128;
const DDS_HEIGHT = 12;

/** Put two DDS images of the same format and size, without smaller copies inside, one below the other. */
export function stackImages(top: Uint8Array, bottom: Uint8Array): Uint8Array<ArrayBuffer> {
  if ([...top.subarray(0, DDS_HEADER)].some((byte, i) => byte !== bottom[i])) {
    throw new Error('Images have different formats');
  }
  const image = new Uint8Array(top.length + bottom.length - DDS_HEADER);
  image.set(top);
  image.set(bottom.subarray(DDS_HEADER), top.length);
  const header = new DataView(image.buffer);
  header.setUint32(DDS_HEIGHT, header.getUint32(DDS_HEIGHT, true) * 2, true);
  return image;
}
