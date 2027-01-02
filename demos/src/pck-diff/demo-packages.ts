import type { AutoangelModule } from '@shared/../types/autoangel';
import { normalizePath } from '@shared/util/path';

const FOLDER = 'models\\npcs\\怪物\\11木元素\\花苞食人花\\b身高';
const MODEL = `${FOLDER}\\利齿绿萼.ecm`;
const SKIN = `${FOLDER}\\利齿绿萼二级.ski`;
const TEXTURE = `${FOLDER}\\textures\\花苞食人花2.dds`;
const NOTES = `${FOLDER}\\changes.txt`;

/** The changed file that is shown first. */
export const DEMO_DIFF_PATH = normalizePath(MODEL);

/** Two versions of the demo package: as it is, and with a file of each kind of change. */
export async function makeDemoVersions(wasm: AutoangelModule, demo: File): Promise<{ left: File; right: File }> {
  using pkg = await wasm.PckPackage.parse(new Uint8Array(await demo.arrayBuffer()));
  const [model, texture] = await Promise.all([pkg.getFile(MODEL), pkg.getFile(TEXTURE)]);
  if (!model || !texture) throw new Error('The demo package has other files than expected.');

  using builder = pkg.toBuilder();
  builder.addFile(MODEL, editModel(model));
  builder.addFile(TEXTURE, recolorDxt1(texture));
  builder.addFile(NOTES, new TextEncoder().encode(
    'The flower is yellow now.\r\nIts effects are faster and its sounds are quieter.\r\n',
  ));
  builder.removeFile(SKIN);
  return {
    left: new File([demo], 'demo_old.pck'),
    right: new File([new Uint8Array(builder.toBytes())], 'demo_new.pck'),
  };
}

/** Works on bytes, as browsers can't write the GBK encoding of the file. */
function editModel(data: Uint8Array): Uint8Array {
  const text = Array.from(data, (byte) => String.fromCharCode(byte)).join('')
    .replaceAll('GfxSpeed: 1.000000', 'GfxSpeed: 1.500000')
    .replaceAll('Volume: 100', 'Volume: 60');
  return Uint8Array.from(text, (char) => char.charCodeAt(0));
}

/** Swaps green and blue in a DXT1 texture: purple turns yellow. */
function recolorDxt1(data: Uint8Array): Uint8Array {
  const HEADER_SIZE = 128;
  const BLOCK_SIZE = 8;
  const result = data.slice();
  const view = new DataView(result.buffer);
  const swapChannels = (color: number) =>
    (color & 0xf800) | ((color & 0x1f) << 6) | ((color >> 6) & 0x1f);
  for (let at = HEADER_SIZE; at + BLOCK_SIZE <= result.length; at += BLOCK_SIZE) {
    const before = [view.getUint16(at, true), view.getUint16(at + 2, true)];
    const hasFourColors = before[0] > before[1];
    let [first, second] = before.map(swapChannels);
    // The order of the two colors tells how the block is coded, so it has to stay.
    if (first === second && hasFourColors) {
      view.setUint32(at + 4, 0, true);
    } else if (hasFourColors !== first > second) {
      [first, second] = [second, first];
      view.setUint32(at + 4, swapIndices(view.getUint32(at + 4, true), hasFourColors), true);
    }
    view.setUint16(at, first, true);
    view.setUint16(at + 2, second, true);
  }
  return result;
}

/** Pixels have 2 bits each: 0 and 1 are the colors, 2 and 3 are between them, or 2 is the middle and 3 is transparent. */
function swapIndices(indices: number, hasFourColors: boolean): number {
  const swapped = hasFourColors ? 0x55555555 : ~(indices >>> 1) & 0x55555555;
  return (indices ^ swapped) >>> 0;
}
