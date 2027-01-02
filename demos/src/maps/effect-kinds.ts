import type { Effect } from 'autoangel';
import { normalizePath } from '@shared/util/path';
import type { EffectKind } from './worker-protocol';

export const effectKey = ({ path, time }: Pick<EffectKind, 'path' | 'time'>) => `${path}|${time}`;

/** Effects by file and by the time when they play. */
export function groupEffects(effects: readonly Effect[]): EffectKind[] {
  const kinds = new Map<string, EffectKind>();
  for (const { export_id: id, gfx_path, valid_time: time, pos, dir, up, scale, speed, alpha } of effects) {
    const path = normalizePath(gfx_path);
    const key = effectKey({ path, time });
    let kind = kinds.get(key);
    if (!kind) kinds.set(key, kind = { path, time, places: [] });
    kind.places.push({ id, pos, dir, up, scale, speed, alpha });
  }
  return [...kinds.values()];
}
