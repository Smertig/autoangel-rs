import type { MapScene } from 'autoangel';
import { normalizePath } from '@shared/util/path';
import type { ModelKind } from './worker-protocol';

/** Animated models by file and action. */
export function groupModels({ animated_models }: Pick<MapScene, 'animated_models'>): ModelKind[] {
  const kinds = new Map<string, ModelKind>();
  for (const { model_path, action, pos, dir, up, scale } of animated_models) {
    const path = normalizePath(model_path);
    const key = `${path}|${action}`;
    let kind = kinds.get(key);
    if (!kind) kinds.set(key, kind = { path, action, places: [] });
    kind.places.push({ pos, dir, up, scale });
  }
  return [...kinds.values()];
}
