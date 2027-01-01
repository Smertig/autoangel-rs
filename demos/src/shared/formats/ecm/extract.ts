import type { EcmEvent } from 'autoangel';
import type { AutoangelModule } from '../../../types/autoangel';
import type { RefExtractor } from '../../../pck/index/extractors';
import type { RawRef } from '../../../pck/index/types';
import { ENGINE_PATH_PREFIXES, withEnginePrefixes } from '../../components/gfx/util/resolveEnginePath';
import { resolvePath, skinCandidates } from '../../util/model-dependencies';

// Mirror of EcmEvent.event_type values used by the model viewer's
// `buildAnimEventMap` (see gfx-runtime/event-map.ts). Kept local
// to avoid a UI-internal import from this pure data extractor.
const EVENT_GFX = 100;
const EVENT_SOUND = 101;

/** Extracts the direct refs of an ECM: the linked SMD, additional SKI
 *  skins, child ECMs, plus the GFX/sound paths of persistent events
 *  and of combined actions (timeline events on animations). Recursion is
 *  handled by the indexer — each child ECM and each emitted GFX is indexed
 *  independently when its file is reached. */
export const ecmExtractor: RefExtractor = {
  name: 'ecm',
  ext: '.ecm',
  version: 4,
  extract(data, sourcePath, wasm: AutoangelModule): RawRef[] {
    using ecm = wasm.EcmModel.parse(data);
    const refs: RawRef[] = [];

    if (ecm.skinModelPath) {
      refs.push({
        kind: 'skin-model',
        raw: ecm.skinModelPath,
        candidates: [resolvePath(ecm.skinModelPath, sourcePath)],
      });
    }

    for (const sp of ecm.additionalSkins ?? []) {
      if (!sp) continue;
      refs.push({
        kind: 'additional-skin',
        raw: sp,
        candidates: skinCandidates(resolvePath(sp, sourcePath)),
      });
    }

    for (let i = 0; i < ecm.childCount; i++) {
      const child = ecm.getChild(i);
      if (!child) continue;
      refs.push({
        kind: 'child-ecm',
        raw: child.path,
        candidates: [resolvePath(child.path, sourcePath)],
      });
    }

    const addEvent = (ev: EcmEvent | undefined) => {
      if (!ev) return;
      const kind = ev.event_type === EVENT_GFX ? 'gfx' : ev.event_type === EVENT_SOUND ? 'sound' : null;
      if (!kind) return;
      for (const raw of [ev.fx_file_path, ...ev.other_fx_file_paths]) {
        if (raw) refs.push({ kind, raw, candidates: withEnginePrefixes(raw, ENGINE_PATH_PREFIXES[kind]) });
      }
    };
    for (let i = 0; i < ecm.coGfxCount; i++) addEvent(ecm.getCoGfx(i));
    const actionCount = ecm.combineActionCount ?? 0;
    for (let i = 0; i < actionCount; i++) {
      const eventCount = ecm.combineActionEventCount(i);
      for (let e = 0; e < eventCount; e++) {
        addEvent(ecm.getEvent(i, e));
      }
    }

    return refs;
  },
};
