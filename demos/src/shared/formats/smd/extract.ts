import type { AutoangelModule } from '../../../types/autoangel';
import type { RefExtractor } from '../../../pck/index/extractors';
import type { RawRef } from '../../../pck/index/types';
import { resolvePath, skinCandidates, tcksDirPath } from '../../util/model-dependencies';
import { normalizePath } from '../../util/path';

/** Extracts the direct refs of an SMD: skeleton (.bon), skin paths (.ski),
 *  the optional tcksDir which the indexer expands into per-`.stck`
 *  animation edges, and the `.stck` files that actions name. No
 *  recursion — child refs are followed by their own extractors when those
 *  files are indexed. */
export const smdExtractor: RefExtractor = {
  name: 'smd',
  ext: '.smd',
  version: 2,
  extract(data, sourcePath, wasm: AutoangelModule): RawRef[] {
    const smd = wasm.parseSmd(data);
    const refs: RawRef[] = [];

    if (smd.skeleton_path) {
      refs.push({
        kind: 'skeleton',
        raw: smd.skeleton_path,
        candidates: [resolvePath(smd.skeleton_path, sourcePath)],
      });
    }

    for (const skinPath of smd.skin_paths ?? []) {
      if (!skinPath) continue;
      refs.push({
        kind: 'skin',
        raw: skinPath,
        candidates: skinCandidates(resolvePath(skinPath, sourcePath)),
      });
    }

    const tcksDir = tcksDirPath(sourcePath, smd.tcks_dir ?? undefined);
    if (smd.tcks_dir) {
      refs.push({
        kind: 'animation',
        raw: smd.tcks_dir,
        candidates: [],
        dirCandidates: [tcksDir],
        dirExt: '.stck',
      });
    }
    for (const { tck_file } of smd.actions) {
      if (!tck_file) continue;
      refs.push({
        kind: 'animation',
        raw: tck_file,
        candidates: [normalizePath(`${tcksDir}/${tck_file}`)],
      });
    }

    return refs;
  },
};
