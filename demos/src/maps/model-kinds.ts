import type { AnimatedModel } from 'autoangel';
import { normalizePath } from '@shared/util/path';
import type { ModelKind } from './worker-protocol';

export const modelKey = ({ path, action }: Pick<ModelKind, 'path' | 'action'>) => `${path}|${action}`;

/** Animated models by file and action. */
export function groupModels(models: readonly AnimatedModel[]): ModelKind[] {
  const kinds = new Map<string, ModelKind>();
  for (const { export_id, model_path, action, pos, dir, up, scale } of models) {
    const path = normalizePath(model_path);
    const key = modelKey({ path, action });
    let kind = kinds.get(key);
    if (!kind) kinds.set(key, kind = { path, action, places: [] });
    kind.places.push({ id: export_id, pos, dir, up, scale });
  }
  return [...kinds.values()];
}
