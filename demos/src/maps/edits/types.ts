import type { AnimatedModel, Effect } from 'autoangel';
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

export interface EffectChange {
  /** The same for an effect. */
  id: number;
  effect: Effect | null;
}

/** A file that the archives do not have. */
export interface StepFile {
  /** Normalized, in the client's folder. */
  path: string;
  data: Blob;
}

export interface MapStep extends Step {
  /** Of animated models. */
  changes: ModelChange[];
  buildings?: BuildingChange[];
  effects?: EffectChange[];
  /** Imported models, which added buildings are copies of, with their textures. */
  files?: StepFile[];
}

export type MapHistory = History<MapStep>;

export const NO_HISTORY: MapHistory = { steps: [], position: 0 };

/** What the steps in effect do to objects of a kind: as they are after them, or null if deleted, by ID. */
function lastChanges<T>(
  { steps, position }: MapHistory, changesOf: (step: MapStep) => Array<[id: number, object: T | null]>,
): Map<number, T | null> {
  const changed = new Map<number, T | null>();
  for (const [id, object] of steps.slice(0, position).flatMap(changesOf)) {
    // The map did not have it.
    if (object === null && id < 0) changed.delete(id);
    else changed.set(id, object);
  }
  return changed;
}

const modelChanges = (history: MapHistory) =>
  lastChanges<AnimatedModel>(history, ({ changes }) => changes.map(({ id, model }) => [id, model]));

const effectChanges = (history: MapHistory) =>
  lastChanges<Effect>(history, ({ effects = [] }) => effects.map(({ id, effect }) => [id, effect]));

export const buildingChanges = (history: MapHistory) =>
  lastChanges<EditedBuilding>(history, ({ buildings = [] }) => buildings.map(({ id, building }) => [id, building]));

function applyChanges<T extends { export_id: number }>(
  original: readonly T[], changed: Map<number, T | null>,
): readonly T[] {
  if (changed.size === 0) return original;
  const kept = original.flatMap((object) => {
    const edited = changed.get(object.export_id);
    return edited === undefined ? [object] : edited ?? [];
  });
  return [...kept, ...[...changed].flatMap(([id, object]) => (id < 0 && object ? [object] : []))];
}

/** Models of the map with the steps in effect. */
export function currentModels(original: readonly AnimatedModel[], history: MapHistory): readonly AnimatedModel[] {
  return applyChanges(original, modelChanges(history));
}

/** The same for effects. */
export function currentEffects(original: readonly Effect[], history: MapHistory): readonly Effect[] {
  return applyChanges(original, effectChanges(history));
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

/** A building of an imported model, whose origin is at the middle of its bottom. */
export function createBuilding(file: string, pos: Vec3): EditedBuilding {
  return { file, pos, dir: [0, 0, 1], up: [0, 1, 0], reflect: false, refract: false };
}

/** Number of models that are added, changed or deleted by the steps in effect. */
export function countModelChanges(history: MapHistory): number {
  return modelChanges(history).size;
}

export function countEffectChanges(history: MapHistory): number {
  return effectChanges(history).size;
}

/** The same for everything. */
export function countChanges(history: MapHistory): number {
  return countModelChanges(history) + buildingChanges(history).size + countEffectChanges(history);
}

/** For an object to add after the steps in effect. */
export function newId({ steps, position }: MapHistory): number {
  const ids = steps.slice(0, position)
    .flatMap(({ changes, buildings = [], effects = [] }) => [...changes, ...buildings, ...effects])
    .map(({ id }) => id);
  return Math.min(0, ...ids) - 1;
}

/** As the library takes them: it chooses IDs of new models itself. */
export function modelsToWrite(models: readonly AnimatedModel[]): AnimatedModel[] {
  return models.map((model) => ({ ...model, export_id: Math.max(0, model.export_id) }));
}

export function modelName({ model_path }: AnimatedModel): string {
  return basename(normalizePath(model_path));
}

/** Of its file, in the archives. */
export function effectPath({ gfx_path }: Effect): string {
  return normalizePath(`gfx/${gfx_path}`);
}

export function effectName(effect: Effect): string {
  return basename(effectPath(effect));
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

export const AXES = ['x', 'y', 'z'] as const;
export type Axis = typeof AXES[number];

type Direction = Omit<BuildingPose, 'pos'>;

const DEGREES = 180 / Math.PI;

/** Around the vertical axis, more degrees are clockwise, seen from above. */
function rotateVector(vector: Vec3, axis: Axis, degrees: number): Vec3 {
  const angle = degrees / DEGREES;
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

/**
 * Degrees around X, Y and Z, which are applied in the order Z, X, Y, as in Unity. Other degrees can give the same
 * direction: these have X from -90 to 90.
 */
export function rotationOf({ dir, up }: Direction): Vec3 {
  const level = Math.hypot(dir[0], dir[2]);
  // What looks straight up or down is turned as if it had been tilted there.
  const [east, north] = level > 1e-6 ? [dir[0], dir[2]] : [up[0], up[2]].map((v) => -v * Math.sign(dir[1]));
  const x = Math.atan2(-dir[1], level) * DEGREES;
  const y = Math.atan2(east, north) * DEGREES;
  const rolled = rotateVector(rotateVector(up, 'y', -y), 'x', -x);
  return [x, (y + 360) % 360, Math.atan2(-rolled[0], rolled[1]) * DEGREES];
}

/** The reverse of `rotationOf`. */
export function directionOf([x, y, z]: Vec3): Direction {
  const rotate = (vector: Vec3) => rotateVector(rotateVector(rotateVector(vector, 'z', z), 'x', x), 'y', y);
  return { dir: rotate([0, 0, 1]), up: rotate([0, 1, 0]) };
}

/** Where a model looks, in whole degrees clockwise from north, seen from above. */
export function heading(item: Direction): number {
  return Math.round(rotationOf(item)[1]) % 360;
}

/** Turn around the vertical axis. */
export function turnTo<T extends BuildingPose>(item: T, degrees: number): T {
  return rotateAround(item, 'y', degrees - rotationOf(item)[1], item.pos);
}

/** Title of a step that turns around an axis. */
export function turnTitle(axis: Axis, name: string): string {
  return `${axis === 'y' ? 'Turned' : 'Tilted'} ${name}`;
}

/** The middle of the bottom of a building by its bounds in scene space; in the game's coordinates. */
export function footOf(bounds: { min: Vec3; max: Vec3 } | null): Vec3 | null {
  if (!bounds) return null;
  const { min, max } = bounds;
  return flipZ([(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2]);
}

/** Make a building `size` times as large as in its file, leaving the point `foot` of it in place. */
export function resize<T extends BuildingPose>(building: T, size: number, foot: Vec3): T {
  const by = size / (building.size ?? 1);
  return { ...building, size, pos: building.pos.map((v, i) => foot[i] + (v - foot[i]) * by) as Vec3 };
}
