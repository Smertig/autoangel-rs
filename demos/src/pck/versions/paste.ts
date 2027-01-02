import type { CopiedModel } from '@shared/util/copied-model';
import { createPatch } from '@shared/util/create-patch';
import { normalizePath } from '@shared/util/path';
import type { AutoangelModule } from '../../types/autoangel';
import { withConverted, type Conversion } from './convert';
import type { Versions } from './formats';

/** The files of a copied model, itself first: its patch adds all of them. */
export async function readCopiedFiles(wasm: AutoangelModule, patchBlob: Blob): Promise<Map<string, Uint8Array>> {
  using patch = wasm.Patch.parse(new Uint8Array(await patchBlob.arrayBuffer()));
  return new Map(patch.files().map(({ path }) => [normalizePath(path), patch.apply(path)!]));
}

/** Versions to paste files in: the chosen ones, or else those that the packages seem to have. */
export function pasteTargets(
  newest: Versions,
  { picked, saved, detected }: { picked: Versions; saved: Versions; detected: Versions },
): Versions {
  return Object.fromEntries(Object.entries(newest).map(([ext, version]) =>
    [ext, Math.min(version!, picked[ext] ?? saved[ext] ?? detected[ext] ?? version!)]));
}

/** A patch that adds the files of a copied model, with the converted ones in place of theirs. */
export function createPastePatch(
  wasm: AutoangelModule,
  copied: CopiedModel,
  files: ReadonlyMap<string, Uint8Array>,
  conversions: readonly Conversion[],
): Promise<Blob> | Blob {
  if (conversions.length === 0) return copied.patch;
  return createPatch(
    wasm,
    [...withConverted(files, conversions)].map(([path, data]) => ({ path, before: null, after: async () => data })),
    '',
  );
}
