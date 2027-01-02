import type { EcmModel } from 'autoangel';
import type { PackageView } from '@shared/package';
import { normalizePath } from '@shared/util/path';
import type { AutoangelModule } from '../types/autoangel';

/** The game plays it when a model lacks the action that the map names. */
const DEFAULT_ACTION = '休闲';
/** Models without the default action, such as most mounts, stand still in an odd pose unless the map names another. */
const STANDING_ACTION = '站立';

export function actionNames(ecm: EcmModel): string[] {
  return Array.from({ length: ecm.combineActionCount }, (_, i) => ecm.combineActionName(i) ?? '');
}

/** The action that the game plays when the map names `action`; null if the model stands still. */
export function playedAction(names: readonly string[], action: string): string | null {
  return [action, DEFAULT_ACTION].find((name) => names.includes(name)) ?? null;
}

/** What the map should name for a new model. */
export function newModelAction(names: readonly string[]): string {
  return !names.includes(DEFAULT_ACTION) && names.includes(STANDING_ACTION) ? STANDING_ACTION : '';
}

/** Actions of an `.ecm` file. Empty if it cannot be read: the map reports that when it shows the model. */
export async function readActionNames(wasm: AutoangelModule, pkg: PackageView, path: string): Promise<string[]> {
  try {
    const data = await pkg.read(normalizePath(path));
    if (!data) return [];
    using ecm = wasm.EcmModel.parse(data);
    return [...new Set(actionNames(ecm))];
  } catch {
    return [];
  }
}
