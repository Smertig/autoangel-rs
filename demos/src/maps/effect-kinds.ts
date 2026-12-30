import type { MapScene } from 'autoangel';
import { normalizePath } from '@shared/util/path';
import type { EffectKind } from './worker-protocol';

const AT_NIGHT = 1;

/** Effects by file. The ground has the light of the day, so those of the night are left out. */
export function groupEffects({ effects }: Pick<MapScene, 'effects'>): EffectKind[] {
  const kinds = new Map<string, EffectKind>();
  for (const { gfx_path, valid_time, ...place } of effects) {
    if (valid_time === AT_NIGHT) continue;
    const path = normalizePath(gfx_path);
    const kind = kinds.get(path);
    if (kind) kind.places.push(place);
    else kinds.set(path, { path, places: [place] });
  }
  return [...kinds.values()];
}
