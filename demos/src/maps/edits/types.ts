import type { AnimatedModel } from 'autoangel';
import type { History, Step } from '@shared/edits/history';
import { basename, normalizePath } from '@shared/util/path';
import { flipZ } from '../location';
import type { Vec3 } from '../worker-protocol';

export interface ModelChange {
  /** `export_id` of the model; negative for models that the map did not have. */
  id: number;
  /** As it is after the step; null if it is deleted. */
  model: AnimatedModel | null;
}

export interface MapStep extends Step {
  changes: ModelChange[];
}

export type MapHistory = History<MapStep>;

export const NO_HISTORY: MapHistory = { steps: [], position: 0 };

/** Models of the map with the steps in effect. */
export function currentModels(
  original: readonly AnimatedModel[], { steps, position }: MapHistory,
): readonly AnimatedModel[] {
  if (position === 0) return original;
  const models = new Map(original.map((model) => [model.export_id, model]));
  for (const { id, model } of steps.slice(0, position).flatMap((step) => step.changes)) {
    if (model) models.set(id, model);
    else models.delete(id);
  }
  return [...models.values()];
}

/** Number of models that are added, changed or deleted by the steps in effect. */
export function countChanges({ steps, position }: MapHistory): number {
  const changed = new Map<number, AnimatedModel | null>();
  for (const { id, model } of steps.slice(0, position).flatMap((step) => step.changes)) changed.set(id, model);
  return [...changed].filter(([id, model]) => id >= 0 || model !== null).length;
}

/** For a model to add after the steps in effect. */
export function newModelId({ steps, position }: MapHistory): number {
  return Math.min(0, ...steps.slice(0, position).flatMap((step) => step.changes.map(({ id }) => id))) - 1;
}

/** As the library takes them: it chooses IDs of new models itself. */
export function modelsToWrite(models: readonly AnimatedModel[]): AnimatedModel[] {
  return models.map((model) => ({ ...model, export_id: Math.max(0, model.export_id) }));
}

export function modelName({ model_path }: AnimatedModel): string {
  return basename(normalizePath(model_path));
}

/** A model that stands at a point of the scene and looks at the camera. */
export function createModel(id: number, path: string, at: Vec3, eye: Vec3): AnimatedModel {
  const [pos, camera] = [flipZ(at), flipZ(eye)];
  const [x, z] = [camera[0] - pos[0], camera[2] - pos[2]];
  const distance = Math.hypot(x, z);
  return {
    export_id: id,
    model_path: path.replace(/\//g, '\\'),
    // The game plays the default one.
    action: '',
    pos,
    dir: distance > 0 ? [x / distance, 0, z / distance] : [0, 0, 1],
    up: [0, 1, 0],
    scale: 1,
  };
}

/** Where a model looks, in whole degrees clockwise from north, seen from above. */
export function heading({ dir, up }: AnimatedModel): number {
  // A model that looks straight up or down still turns.
  const [x, , z] = Math.hypot(dir[0], dir[2]) > 1e-3 ? dir : up;
  return (Math.round((Math.atan2(x, z) * 180) / Math.PI) + 360) % 360;
}

/** Turn a model around the vertical axis. */
export function turnTo(model: AnimatedModel, degrees: number): AnimatedModel {
  const angle = ((degrees - heading(model)) * Math.PI) / 180;
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const turn = ([x, y, z]: Vec3): Vec3 => [x * cos + z * sin, y, z * cos - x * sin];
  return { ...model, dir: turn(model.dir), up: turn(model.up) };
}
