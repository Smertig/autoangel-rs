import type { AnimatedModel } from 'autoangel';
import type { History, Step } from '@shared/edits/history';
import { basename, normalizePath } from '@shared/util/path';
import { flipZ } from '../location';
import type { BuildingInfo, BuildingPose, EditedBuilding, Vec3 } from '../worker-protocol';

export interface ModelChange {
  /** `export_id` of the model; negative for models that the map did not have. */
  id: number;
  /** As it is after the step; null if it is deleted. */
  model: AnimatedModel | null;
}

export interface BuildingChange {
  /** The same for a building. */
  id: number;
  building: EditedBuilding | null;
}

export interface MapStep extends Step {
  /** Of animated models. */
  changes: ModelChange[];
  buildings?: BuildingChange[];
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

/** What the steps in effect do to buildings: as they are after them, or null if deleted. */
export function buildingChanges({ steps, position }: MapHistory): Map<number, EditedBuilding | null> {
  const changed = new Map<number, EditedBuilding | null>();
  for (const { id, building } of steps.slice(0, position).flatMap((step) => step.buildings ?? [])) {
    if (building === null && id < 0) changed.delete(id);
    else changed.set(id, building);
  }
  return changed;
}

/** Buildings of the map with the steps in effect. Those that did not change are the same objects. */
export function currentBuildings(original: readonly BuildingInfo[], history: MapHistory): readonly BuildingInfo[] {
  const changed = buildingChanges(history);
  if (changed.size === 0) return original;
  const edit = (info: Pick<BuildingInfo, 'id' | 'path'>, edited: EditedBuilding): BuildingInfo =>
    ({ ...info, pos: flipZ(edited.pos), reflect: edited.reflect, refract: edited.refract, edited });
  const kept = original.flatMap((info) => {
    const edited = changed.get(info.id);
    if (edited === undefined) return [info];
    return edited ? [edit(info, edited)] : [];
  });
  const added = [...changed].flatMap(([id, edited]) => (id < 0 && edited ? [edit({ id, path: edited.file }, edited)] : []));
  return [...kept, ...added];
}

/** Number of models that are added, changed or deleted by the steps in effect. */
export function countModelChanges({ steps, position }: MapHistory): number {
  const changed = new Map<number, AnimatedModel | null>();
  for (const { id, model } of steps.slice(0, position).flatMap((step) => step.changes)) changed.set(id, model);
  return [...changed].filter(([id, model]) => id >= 0 || model !== null).length;
}

/** The same for models and buildings. */
export function countChanges(history: MapHistory): number {
  return countModelChanges(history) + buildingChanges(history).size;
}

/** For a model or a building to add after the steps in effect. */
export function newId({ steps, position }: MapHistory): number {
  const ids = steps.slice(0, position).flatMap(({ changes, buildings = [] }) => [...changes, ...buildings].map(({ id }) => id));
  return Math.min(0, ...ids) - 1;
}

/** As the library takes them: it chooses IDs of new models itself. */
export function modelsToWrite(models: readonly AnimatedModel[]): AnimatedModel[] {
  return models.map((model) => ({ ...model, export_id: Math.max(0, model.export_id) }));
}

export function modelName({ model_path }: AnimatedModel): string {
  return basename(normalizePath(model_path));
}

/** A model that stands at a point of the scene and looks at the camera. */
export function createModel(id: number, path: string, action: string, at: Vec3, eye: Vec3): AnimatedModel {
  const [pos, camera] = [flipZ(at), flipZ(eye)];
  const [x, z] = [camera[0] - pos[0], camera[2] - pos[2]];
  const distance = Math.hypot(x, z);
  return {
    export_id: id,
    model_path: path.replace(/\//g, '\\'),
    action,
    pos,
    dir: distance > 0 ? [x / distance, 0, z / distance] : [0, 0, 1],
    up: [0, 1, 0],
    scale: 1,
  };
}

/** Where a model looks, in whole degrees clockwise from north, seen from above. */
export function heading({ dir, up }: Omit<BuildingPose, 'pos'>): number {
  // A model that looks straight up or down still turns.
  const [x, , z] = Math.hypot(dir[0], dir[2]) > 1e-3 ? dir : up;
  return (Math.round((Math.atan2(x, z) * 180) / Math.PI) + 360) % 360;
}

const AXES = ['x', 'y', 'z'] as const;
export type Axis = typeof AXES[number];

/** Around the vertical axis, more degrees are clockwise, seen from above. */
function rotateVector(vector: Vec3, axis: Axis, degrees: number): Vec3 {
  const angle = (degrees * Math.PI) / 180;
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const first = (AXES.indexOf(axis) + 1) % 3;
  const second = (first + 1) % 3;
  const rotated: Vec3 = [...vector];
  rotated[first] = vector[first] * cos - vector[second] * sin;
  rotated[second] = vector[first] * sin + vector[second] * cos;
  return rotated;
}

/** Turn or tilt around an axis of the map through `center`. */
export function rotateAround<T extends BuildingPose>(item: T, axis: Axis, degrees: number, center: Vec3): T {
  const rotate = (vector: Vec3) => rotateVector(vector, axis, degrees);
  const fromCenter = rotate(item.pos.map((v, i) => v - center[i]) as Vec3);
  return {
    ...item, pos: center.map((v, i) => v + fromCenter[i]) as Vec3, dir: rotate(item.dir), up: rotate(item.up),
  };
}

/** Turn around the vertical axis through `center`. */
export function turnTo<T extends BuildingPose>(item: T, degrees: number, center = item.pos): T {
  return rotateAround(item, 'y', degrees - heading(item), center);
}
