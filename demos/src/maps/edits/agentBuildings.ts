import type { BmdModel } from 'autoangel';
import { normalizePath } from '@shared/util/path';
import { buildingPath, flipZ } from '../location';
import { mergeBuildings } from '../merge-buildings';
import type { BuildingInfo, EditedBuilding, Vec3 } from '../worker-protocol';
import { checkNumbers, createGroundAt, movePos, type AgentPlace } from './agentPlaces';
import { currentBuildings, footOf, newId, resize, turnTo, type BuildingChange, type MapHistory } from './types';

/** What an agent asks for, in the game's coordinates. */
export interface AgentBuildingChange extends AgentPlace {
  action: 'add' | 'change' | 'delete';
  id?: number;
  path?: string;
  /** How many times larger than in the file. */
  size?: number;
}

export interface PlanBuildingsOptions {
  /** Name of the map. */
  map: string;
  original: readonly BuildingInfo[];
  /** `.bmd` files of the client. */
  files: readonly string[];
  /** Fails if there is no such model in the archives or it cannot be read. */
  readModel: (path: string) => Promise<BmdModel>;
  /** In scene space; null outside of the map. */
  getGroundHeight: (x: number, z: number) => Promise<number | null>;
}

/** Bounds of a building in scene space; null if it is not drawn. */
export function measure(model: BmdModel, pose: EditedBuilding): { min: Vec3; max: Vec3 } | null {
  return mergeBuildings([{ id: 0, data: new Uint8Array(), pose }], () => model).boxes[0] ?? null;
}

/** A building as it is, with what only its model tells. */
export async function describeBuilding(
  map: string, info: BuildingInfo, readModel: PlanBuildingsOptions['readModel'],
): Promise<EditedBuilding> {
  if (info.edited) return info.edited;
  const file = buildingPath(map, info);
  const { dir, up } = await readModel(file);
  return { file, pos: flipZ(info.pos), dir, up, reflect: info.reflect, refract: info.refract };
}

export function checkSize(size: number | undefined): void {
  // The model stores 32-bit numbers.
  if (size !== undefined && !(Math.fround(size) > 0 && Number.isFinite(Math.fround(size)))) {
    throw new Error('size has to be greater than 0 and fit a 32-bit number.');
  }
}

/** Turns requests of an agent into changes of one step. Fails if any of them is not possible. */
export async function planBuildingChanges(
  requests: readonly AgentBuildingChange[], history: MapHistory,
  { map, original, files, readModel, getGroundHeight }: PlanBuildingsOptions,
): Promise<BuildingChange[]> {
  const buildings = new Map(currentBuildings(original, history).map((info) => [info.id, info]));
  const filesByPath = new Map(files.map((path) => [normalizePath(path), path]));
  const groundAt = createGroundAt(getGroundHeight);
  let nextId = newId(history);

  function findBuilding(id: number | undefined): BuildingInfo {
    const building = id === undefined ? undefined : buildings.get(id);
    if (!building) throw new Error(`There is no building ${id} on the map. See find_buildings.`);
    return building;
  }

  /** A resized building stands as high above the ground as before, and its origin is where it was asked to be. */
  async function moveAndResize(
    building: EditedBuilding, { x, y, z, size }: Pick<AgentBuildingChange, 'x' | 'y' | 'z' | 'size'>,
  ): Promise<EditedBuilding> {
    const moved = { ...building, pos: await movePos(building.pos, { x, y, z }, groundAt) };
    if (size === undefined) return moved;
    const resized = resize(moved, size, footOf(measure(await readModel(building.file), moved)) ?? moved.pos);
    return { ...resized, pos: [x ?? resized.pos[0], y ?? resized.pos[1], z ?? resized.pos[2]] };
  }

  async function add({ path, x, z, turn, y, size }: AgentBuildingChange): Promise<EditedBuilding> {
    if (path === undefined || x === undefined || z === undefined) throw new Error('"add" needs path, x and z.');
    const file = filesByPath.get(normalizePath(path));
    if (file === undefined) throw new Error(`There is no building file "${path}". See find_building_files.`);
    const place = (building: EditedBuilding) => (turn === undefined ? building : turnTo(building, turn));

    const same = [...buildings.values()].find((info) => normalizePath(buildingPath(map, info)) === normalizePath(file));
    if (same) {
      return place(await moveAndResize(await describeBuilding(map, same, readModel), { x, y, z, size }));
    }
    const ground = await groundAt(x, z);
    const model = await readModel(file);
    const building = place({ file, pos: [x, y ?? 0, z], dir: model.dir, up: model.up, size, reflect: false, refract: false });
    if (y === undefined) building.pos = [x, ground - (measure(model, building)?.min[1] ?? 0), z];
    return building;
  }

  async function change({ id, turn, size, ...place }: AgentBuildingChange): Promise<EditedBuilding> {
    const moved = await moveAndResize(await describeBuilding(map, findBuilding(id), readModel), { ...place, size });
    return turn === undefined ? moved : turnTo(moved, turn);
  }

  const planned: BuildingChange[] = [];
  for (const request of requests) {
    checkNumbers(request);
    checkSize(request.size);
    if (request.action === 'delete') {
      const { id } = findBuilding(request.id);
      buildings.delete(id);
      planned.push({ id, building: null });
      continue;
    }
    const isNew = request.action === 'add';
    const edited = await (isNew ? add(request) : change(request));
    const id = isNew ? nextId-- : request.id!;
    const { file: path, pos, reflect, refract } = edited;
    buildings.set(id, { ...(buildings.get(id) ?? { id, path }), pos: flipZ(pos), reflect, refract, edited });
    planned.push({ id, building: edited });
  }
  return planned;
}
