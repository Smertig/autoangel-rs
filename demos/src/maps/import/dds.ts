const MAX_SIZE = 1024;

const powerOfTwo = (size: number) => Math.min(MAX_SIZE, Math.max(4, 2 ** Math.round(Math.log2(size))));

/** Pixels of smaller and smaller copies, down to one pixel. */
function readLevels(image: CanvasImageSource, width: number, height: number): ImageData[] {
  const levels: ImageData[] = [];
  let source = image;
  for (let size = Math.max(width, height); size >= 1; size /= 2) {
    const canvas = new OffscreenCanvas(Math.max(1, width), Math.max(1, height));
    const context = canvas.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    levels.push(context.getImageData(0, 0, canvas.width, canvas.height));
    source = canvas;
    [width, height] = [width >> 1, height >> 1];
  }
  return levels;
}

/** An uncompressed `.dds` of an image, scaled to sides that are powers of two, as the game needs. */
export function writeDds(image: CanvasImageSource, width: number, height: number): Uint8Array<ArrayBuffer> {
  return encodeDds(readLevels(image, powerOfTwo(width), powerOfTwo(height)));
}

/** A8R8G8B8 with all mipmaps. */
export function encodeDds(levels: ReadonlyArray<Pick<ImageData, 'width' | 'height' | 'data'>>): Uint8Array<ArrayBuffer> {
  const [{ width, height }] = levels;
  const out = new Uint8Array(128 + levels.reduce((size, { data }) => size + data.length, 0));
  const header = new Uint32Array(out.buffer, 0, 32);
  header.set([
    0x20534444, 124, // "DDS "
    0x2100f, // has a pixel format, sizes of sides and of a row, and mipmaps
    height, width, width * 4, 0, levels.length,
  ]);
  header.set([32, 0x41, 0, 32, 0xff0000, 0xff00, 0xff, 0xff000000, 0x401008], 19);
  let at = 128;
  for (const { data } of levels) {
    for (let i = 0; i < data.length; i += 4, at += 4) {
      out[at] = data[i + 2];
      out[at + 1] = data[i + 1];
      out[at + 2] = data[i];
      out[at + 3] = data[i + 3];
    }
  }
  return out;
}
