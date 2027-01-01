import type { AutoangelModule } from '../../../types/autoangel';
import type { RefExtractor } from '../../../pck/index/extractors';
import type { RawRef } from '../../../pck/index/types';
import { ENGINE_PATH_PREFIXES, withEnginePrefixes } from '../../components/gfx/util/resolveEnginePath';
import { normalizePath } from '../../util/path';

/** Extracts asset refs from a GFX file. Each element may carry:
 *  - per-element `tex_file` (particles especially) — engine textures dir
 *  - extra textures of its shader: pixel shaders name them inside the
 *    engine textures dir, HLSL ones by full path
 *  - container body's `gfx_path` — engine gfx dir
 *  - model body's `model_path` — engine models dir
 *  - body of a model with actions: `ecm_path`, a full path
 *  - sound body's `paths` — engine sound dir
 *
 *  Engine-prefix knowledge stays in this extractor (resolves at
 *  extraction time into a candidate list per ref). */
export const gfxExtractor: RefExtractor = {
  name: 'gfx',
  ext: '.gfx',
  version: 3,
  extract(data, _sourcePath, wasm: AutoangelModule): RawRef[] {
    const gfx = wasm.parseGfx(data);
    const refs: RawRef[] = [];

    for (const el of gfx.elements ?? []) {
      for (const file of [el.tex_file, el.pixel_shader?.texture]) {
        if (!file) continue;
        refs.push({
          kind: 'texture',
          raw: file,
          candidates: withEnginePrefixes(file, ENGINE_PATH_PREFIXES.textures),
        });
      }
      for (const { path } of el.hlsl_shader?.textures ?? []) {
        if (path) refs.push({ kind: 'texture', raw: path, candidates: [normalizePath(path)] });
      }
      const body = el.body;
      if (!body) continue;
      if (body.kind === 'container' && body.gfx_path) {
        refs.push({
          kind: 'gfx',
          raw: body.gfx_path,
          candidates: withEnginePrefixes(body.gfx_path, ENGINE_PATH_PREFIXES.gfx),
        });
      } else if (body.kind === 'model' && body.model_path) {
        refs.push({
          kind: 'model',
          raw: body.model_path,
          candidates: withEnginePrefixes(body.model_path, ENGINE_PATH_PREFIXES.models),
        });
      } else if (body.kind === 'ec_model' && body.ecm_path) {
        refs.push({ kind: 'model', raw: body.ecm_path, candidates: [normalizePath(body.ecm_path)] });
      } else if (body.kind === 'sound') {
        for (const sp of body.paths ?? []) {
          if (!sp) continue;
          refs.push({
            kind: 'sound',
            raw: sp,
            candidates: withEnginePrefixes(sp, ENGINE_PATH_PREFIXES.sound),
          });
        }
      }
    }

    return refs;
  },
};
