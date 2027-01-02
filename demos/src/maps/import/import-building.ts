import type { BmdModel } from 'autoangel';
import type { AutoangelModule } from '../../types/autoangel';
import type { StepFile } from '../edits/types';
import type { Vec3 } from '../worker-protocol';
import { encodeDds, writeDds } from './dds';
import { readModel, type ImportedMesh } from './read-model';

export interface ImportedBuilding {
  name: string;
  /** Of the `.bmd` among `files`. */
  path: string;
  /** The `.bmd` and its textures. */
  files: StepFile[];
  model: BmdModel;
  /** Files that the model refers to and that were not given or cannot be read. */
  missing: string[];
}

/** Where the sun of the painted light is, in the game's coordinates. */
const SUN: Vec3 = [-0.41, 0.77, -0.49];
const NIGHT: Vec3 = [0.4, 0.46, 0.62];
/** The game multiplies colors by two, so this leaves the texture as it is. */
const FULL = 127.5;

/** Light by day at a surface, as buildings of the game have it: they get no other. */
export function paintLight([x, y, z]: Vec3): number {
  const direct = Math.max(0, x * SUN[0] + y * SUN[1] + z * SUN[2]);
  return 0.55 + 0.1 * y + 0.5 * direct;
}

const toColor = (channels: Vec3): number => {
  const [r, g, b] = channels.map((v) => Math.min(255, Math.max(0, Math.round(v * FULL))));
  return ((255 << 24) | (r << 16) | (g << 8) | b) >>> 0;
};

/** Of the contents, for paths: the same file is never added twice, and others are not replaced. */
async function hash(data: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  return [...digest.subarray(0, 6)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** A name that every version of the game can read. */
const safeName = (name: string) =>
  name.toLowerCase().replace(/\.[^.]*$/, '').replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'model';

const WHITE = { width: 4, height: 4, data: new Uint8ClampedArray(64).fill(255) };

async function convertTexture(texture: ImportedMesh['texture']): Promise<StepFile> {
  const data = texture
    ? writeDds(texture.image, texture.image.naturalWidth, texture.image.naturalHeight)
    : encodeDds([WHITE]);
  const name = texture ? safeName(texture.name) : 'white';
  return { path: `building/textures/import/${await hash(data)}/${name}.dds`, data: new Blob([data]) };
}

/** Makes a building of an `.fbx` or `.obj` file and its textures. Characters walk through it. */
export async function importBuilding(files: readonly File[], wasm: AutoangelModule): Promise<ImportedBuilding> {
  const { name, meshes, missing } = await readModel(files, wasm);
  const builder = new wasm.BmdBuilder();
  const made = new Map<string, StepFile>();
  let bmd: Uint8Array<ArrayBuffer>;
  try {
    for (const { texture, positions, normals, uvs, colors, indices } of meshes) {
      const file = await convertTexture(texture);
      made.set(file.path, file);
      const light = normals.map(paintLight);
      builder.addMesh({
        texture_map: file.path.replace(/\//g, '\\'),
        positions: new Float32Array(positions.flat()),
        normals: new Float32Array(normals.flat()),
        uvs: new Float32Array(uvs.flat()),
        day_colors: new Uint32Array(colors.map((color, i) => toColor(color.map((v) => v * light[i]) as Vec3))),
        night_colors: new Uint32Array(colors.map((color, i) => toColor(color.map((v, k) => v * light[i] * NIGHT[k]) as Vec3))),
        indices: new Uint32Array(indices),
        // Programs draw both sides, so authors may not notice triangles that are inside out.
        two_sided: true,
      });
    }
    bmd = builder.build() as Uint8Array<ArrayBuffer>;
  } finally {
    builder.free();
  }
  const path = `litmodels/import/${await hash(bmd)}/${safeName(`${name}.`)}.bmd`;
  return { name, path, files: [{ path, data: new Blob([bmd]) }, ...made.values()], model: wasm.parseBmd(bmd), missing };
}
