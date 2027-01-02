/** Formats of model files that can be converted to older versions. */

import type { Downgraded } from 'autoangel';
import { getExtension } from '@shared/util/files';
import type { AutoangelModule } from '../../types/autoangel';

type Convert = (wasm: AutoangelModule, data: Uint8Array, version: number, skeleton?: Uint8Array) => Downgraded;

export interface VersionedFormat {
  ext: string;
  name: string;
  /**
   * Versions that newer files can be converted to, newest first. Of many possible ones, those of
   * files of the game and those that changed the format.
   */
  convertsTo: readonly number[];
  convert: Convert;
}

export const FORMATS: readonly VersionedFormat[] = [
  {
    ext: '.ecm',
    name: 'ECM',
    convertsTo: [72, 71, 70, 68, 67, 66, 65, 62, 60, 59, 57, 56, 54, 53, 52, 50, 49, 48, 47, 46, 45, 43, 42],
    convert: (wasm, data, version) => wasm.downgradeEcm(data, version),
  },
  {
    ext: '.gfx',
    name: 'GFX',
    convertsTo: [
      124, 123, 122, 119, 115, 114, 111, 108, 103, 102, 101, 100, 99, 98, 96, 95, 93, 92, 91, 90, 89, 88,
      87, 86, 85, 84, 83, 82, 81, 79, 78, 77, 76, 75, 74, 73, 72, 71, 69, 67, 64, 62, 61, 60, 59, 58,
    ],
    convert: (wasm, data, version) => wasm.downgradeGfx(data, version),
  },
  {
    ext: '.ski',
    name: 'SKI',
    convertsTo: [9],
    convert: (wasm, data, version) => wasm.downgradeSki(data, version),
  },
  {
    ext: '.smd',
    name: 'SMD',
    convertsTo: [8],
    convert: (wasm, data, version, skeleton) => wasm.downgradeSmd(data, version, skeleton),
  },
  {
    ext: '.stck',
    name: 'STCK',
    convertsTo: [1],
    convert: (wasm, data, version) => wasm.downgradeStck(data, version),
  },
];

/** A version for some of the formats, by extension. */
export type Versions = Readonly<Record<string, number | undefined>>;

export const formatOf = (path: string): VersionedFormat | undefined =>
  FORMATS.find((f) => f.ext === getExtension(path));

/** Version in the header of a file, `null` if it is not of these formats. */
export function readVersion(data: Uint8Array): number | null {
  const head = String.fromCharCode(...data.subarray(0, 200));
  const text = /^\s*\w*Version:\s*(\d+)/i.exec(head);
  if (text) return Number(text[1]);
  const binary = /^(?:MOXB)?(?:IKSA|DMSA|KCTS)/.exec(head);
  if (!binary || data.length < binary[0].length + 4) return null;
  return new DataView(data.buffer, data.byteOffset).getUint32(binary[0].length, true);
}

/** The newest version of each format in `files`. */
export function newestVersions(files: ReadonlyMap<string, Uint8Array>): Versions {
  const newest: Record<string, number> = {};
  for (const [path, data] of files) {
    const ext = formatOf(path)?.ext;
    const version = ext === undefined ? null : readVersion(data);
    if (ext !== undefined && version !== null) newest[ext] = Math.max(version, newest[ext] ?? 0);
  }
  return newest;
}
