import type { MapScene } from 'autoangel';
import { normalizePath } from '@shared/util/path';
import type { EffectKind } from './worker-protocol';

/** Effects by file and by the time when they play. */
export function groupEffects({ effects }: Pick<MapScene, 'effects'>): EffectKind[] {
  const kinds = new Map<string, EffectKind>();
  for (const { gfx_path, valid_time: time, ...place } of effects) {
    const path = normalizePath(gfx_path);
    const key = `${path}|${time}`;
    const kind = kinds.get(key);
    if (kind) kind.places.push(place);
    else kinds.set(key, { path, time, places: [place] });
  }
  return [...kinds.values()];
}
