// A tiny client folder with one map, built from scratch: a hill with two buildings
// in a sea, an effect and an animated model in the air.
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';

const GRID = 4;
const BLOCKS = 4;
const BLOCK_SIZE = 64;
const SIZE = BLOCKS * BLOCK_SIZE;
/** How long the night takes to come. */
const TRANSITION_MS = 2000;
/** Where `glow.gfx` is, in the game's coordinates. */
export const EFFECT = [30, 110, 40] as const;
/** Where the feet of `npc.ecm` are, which looks along -Z. */
export const MODEL = [-30, 110, 40] as const;

class Bytes {
  private readonly parts: Buffer[] = [];
  length = 0;

  raw(data: Buffer): this {
    this.parts.push(data);
    this.length += data.length;
    return this;
  }

  u32(...values: number[]): this {
    return this.raw(Buffer.from(new Uint32Array(values).buffer));
  }

  f32(...values: number[]): this {
    return this.raw(Buffer.from(new Float32Array(values).buffer));
  }

  string(text: string): this {
    return this.u32(text.length).raw(Buffer.from(text));
  }

  padTo(length: number): this {
    return this.raw(Buffer.alloc(length - this.length));
  }

  build(): Buffer {
    return Buffer.concat(this.parts);
  }
}

function terrain(name: string): Buffer {
  const texturesAt = 140;
  const texture = 'grass.dds';
  return new Bytes()
    .u32(0x54524e32, 1).f32(SIZE, SIZE, BLOCK_SIZE)
    .u32(GRID, 0, BLOCKS, BLOCKS)
    .u32(1, 32, BLOCKS, 128, 1, 1, 1, GRID * BLOCKS).f32(2)
    .u32(texturesAt, 1, texturesAt + 4 + texture.length)
    .padTo(texturesAt)
    .string(texture)
    .u32(64).string(name)
    .build();
}

function heightBlocks(): Buffer {
  const count = BLOCKS * BLOCKS;
  const vertices = (GRID + 1) ** 2;
  const blockSize = 16 + vertices * 16;
  const file = new Bytes().u32(0x54424b42, 1, count);
  const start = 12 + count * 4;
  for (let i = 0; i < count; i++) file.u32(start + i * blockSize);
  for (let i = 0; i < count; i++) {
    const [row, col] = [Math.floor(i / BLOCKS), i % BLOCKS];
    file.u32(i, row | (col << 16), 0, 0);
    for (let v = 0; v < vertices; v++) {
      const x = (col + (v % (GRID + 1)) / GRID) / BLOCKS - 0.5;
      const z = (row + Math.floor(v / (GRID + 1)) / GRID) / BLOCKS - 0.5;
      file.f32(60 * Math.exp(-8 * (x * x + z * z)));
    }
    for (let v = 0; v < vertices; v++) file.f32(0, 1, 0);
  }
  return file.build();
}

/** The whole map: white by day and dark blue at night, without a sky. */
function zone(): Buffer {
  const fog = (color: number) => new Bytes().f32(300, 600, 1).u32(color).build();
  const [day, night] = [[0xffc0c0c0, 0xff404040], [0xff101040, 0xff000020]];
  return new Bytes().u32(1, 0).f32(0, 0, 0, SIZE, SIZE, SIZE, 1, 0, 0, 0, 1, 0, 0, 0, 1)
    .raw(fog(0xffffffff)).raw(fog(0xffffffff)).raw(fog(0xff000020))
    .f32(0, -1, 0).u32(...day, ...night).f32(0, 0).u32(0, TRANSITION_MS)
    .raw(Buffer.alloc(24)).f32(1, 1).u32(...day, ...night)
    .raw(fog(0xff000020))
    .raw(Buffer.alloc(7 * 4))
    .build();
}

/** One texture on the whole ground. */
function groundMasks(): Buffer {
  const areaAt = 24 + 28;
  return new Bytes().u32(0x544d4b42, 2, 1, 1, 0, areaAt)
    .u32(0, 0, 0, 1).f32(0.1, 0.1).u32(0)
    .u32(1, 0, 0, 0)
    .build();
}

/** Light of one color on the whole ground, as a DXT1 image of 4×4 pixels. */
function groundLight(rgb565: number): Buffer {
  const image = new Bytes()
    .raw(Buffer.from('DDS ')).u32(124, 0x81007, 4, 4, 8).padTo(76)
    .u32(32, 4).raw(Buffer.from('DXT1')).padTo(108).u32(0x1000).padTo(128)
    .u32(rgb565, 0)
    .build();
  return new Bytes().u32(0x54324c4d, 2, 1, 4, 1, image.length, 28).raw(image).build();
}

function scene(models: string[], lit: boolean): [ecwld: Buffer, ecbsd: Buffer] {
  const dataFile = 'BSData\\1.dat';
  const placed = new Bytes().u32(0x42534446, 12, 1).padTo(72).string(dataFile);
  const water = placed.length;
  placed.u32(0, 0);
  const refs = models.flatMap((model, i) => {
    const offset = placed.length;
    placed.f32(i * 20, 60, 0, 0, 0, 1, 0, 1, 0).u32(0x0101).string(model);
    return [i + 1, offset];
  });
  const effect = new Bytes().u32(101).f32(1, ...EFFECT, 0, 0, 1, 0, 1, 0, 1).u32(2).f32(1).u32(1).string('glow.gfx').build();
  const model = new Bytes().u32(102).f32(...MODEL, 0, 0, -1, 0, 1, 0).string('Models\\npc.ecm').string('stand').build();
  const zoneRef = lit ? [103, placed.length] : [];
  if (lit) placed.raw(zone());
  /** The block that the model stands on, where it has to be. */
  const [filledRow, filledCol] = [(SIZE / 2 - MODEL[2]), (MODEL[0] + SIZE / 2)].map((v) => Math.floor(v / BLOCK_SIZE));
  const place = (row: number, col: number) => row | (col << 16);
  const contents = new Bytes()
    .u32(place(filledRow, filledCol), 0, 1, 0, models.length, zoneRef.length / 2, 1, 1, 0, 0, 0, 104, water, ...refs, ...zoneRef)
    .raw(effect).raw(model).build();
  const blocks = Array.from({ length: BLOCKS * BLOCKS }, (_, i) => {
    const [row, col] = [Math.floor(i / BLOCKS), i % BLOCKS];
    return row === filledRow && col === filledCol ? contents : new Bytes().u32(place(row, col)).padTo(12 * 4).build();
  });
  const list = new Bytes()
    .u32(0x45435744, 12).f32(SIZE, SIZE, BLOCK_SIZE).u32(GRID, blocks.length, BLOCKS, BLOCKS)
    .padTo(116);
  let offset = list.length + blocks.length * 4;
  for (const block of blocks) {
    list.u32(offset);
    offset += block.length;
  }
  list.raw(Buffer.concat(blocks));
  return [list.build(), placed.build()];
}

/** Water over the whole map, 10 meters deep at its edges. */
function waterData(): Buffer {
  const start = 4;
  const file = new Bytes().u32(2)
    .u32(0x10002000, 1, 0xffc0c0c0).f32(10, 3).u32(BLOCKS, BLOCKS).f32(BLOCK_SIZE, 0, 10, 0)
    .raw(Buffer.alloc(BLOCKS * BLOCKS, 1))
    .u32(0);
  return file.u32(start, 1).build();
}

/** Returns the folder to pick on the page. A `lit` map has light of the day and of the night. */
export function writeMapFixture(parent: string, name: string, models: string[], lit = false): string {
  const folder = join(parent, 'element');
  const files = join(folder, 'maps', name);
  mkdirSync(join(files, 'bsdata'), { recursive: true });
  const [ecwld, ecbsd] = scene(models, lit);
  writeFileSync(join(files, `${name}.trn2`), terrain(name));
  writeFileSync(join(files, `${name}.t2bk`), heightBlocks());
  writeFileSync(join(files, `${name}.ecwld`), ecwld);
  writeFileSync(join(files, `${name}.ecbsd`), ecbsd);
  writeFileSync(join(files, 'bsdata', '1.dat'), waterData());
  if (lit) {
    writeFileSync(join(files, `${name}.t2mk`), groundMasks());
    writeFileSync(join(files, `${name}.t2lm`), groundLight(0xffff));
    writeFileSync(join(files, `${name}.t2lm1`), groundLight(0x001f));
  }
  return folder;
}
