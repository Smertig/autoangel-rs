import type { LostField } from 'autoangel';
import { resolvePath } from '@shared/util/model-dependencies';
import { basename } from '@shared/util/path';
import type { AutoangelModule } from '../../types/autoangel';
import { formatOf, readVersion, type Versions } from './formats';

/** A file newer than its target version. */
export type Conversion = { path: string; from: number; to: number } & (
  | { data: Uint8Array; lost: LostField[] }
  | { error: string }
);

/** The skeleton of an SMD: older versions count frames at its rate. */
function readSkeleton(
  wasm: AutoangelModule, path: string, data: Uint8Array, files: ReadonlyMap<string, Uint8Array>,
): Uint8Array | undefined {
  const { skeleton_path: skeleton } = wasm.parseSmd(data);
  return skeleton ? files.get(resolvePath(skeleton, path)) : undefined;
}

/**
 * Convert the files of a model that are newer than `targets`. Files of formats without a target
 * stay as they are.
 */
export function convertFiles(
  wasm: AutoangelModule,
  files: ReadonlyMap<string, Uint8Array>,
  targets: Versions,
): Conversion[] {
  const out: Conversion[] = [];
  for (const [path, data] of files) {
    const format = formatOf(path);
    if (!format) continue;
    const to = targets[format.ext];
    const from = readVersion(data);
    if (to === undefined || from === null || from <= to) continue;
    try {
      const skeleton = format.ext === '.smd' ? readSkeleton(wasm, path, data, files) : undefined;
      using result = format.convert(wasm, data, to, skeleton);
      out.push({ path, from, to, data: result.data, lost: result.lost });
    } catch (e) {
      out.push({ path, from, to, error: e instanceof Error ? e.message : String(e) });
    }
  }
  return out;
}

/** New contents of the files that are converted without an error. */
export const convertedFiles = (conversions: readonly Conversion[]): Map<string, Uint8Array> =>
  new Map(conversions.flatMap((c) => ('data' in c ? [[c.path, c.data] as const] : [])));

/** `files` with the converted ones in place of theirs. */
export const withConverted = (files: ReadonlyMap<string, Uint8Array>, conversions: readonly Conversion[]) =>
  new Map([...files, ...convertedFiles(conversions)]);

/** Title of the step that replaces `count` files of a model. */
export const conversionTitle = (count: number, modelPath: string) =>
  `Converted ${count} ${count === 1 ? 'file' : 'files'} for ${basename(modelPath)}`;
