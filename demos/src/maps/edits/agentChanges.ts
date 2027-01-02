import type { AnimatedModel } from 'autoangel';
import { normalizePath } from '@shared/util/path';
import { flipZ } from '../location';
import { newModelAction } from '../model-actions';
import type { Vec3 } from '../worker-protocol';
import { newModelId, currentModels, turnTo, type MapHistory, type ModelChange } from './types';

/** What an agent asks for, in the game's coordinates. */
export interface AgentModelChange {
  action: 'add' | 'change' | 'delete';
  id?: number;
  path?: string;
  x?: number;
  y?: number;
  z?: number;
  turn?: number;
  animation?: string;
}

export interface PlanOptions {
  original: readonly AnimatedModel[];
  /** `.ecm` files of the client. */
  modelFiles: readonly string[];
  /** Names of the actions of an `.ecm` file. */
  readActions: (path: string) => Promise<string[]>;
  /** In scene space; null outside of the map. */
  getGroundHeight: (x: number, z: number) => Promise<number | null>;
}

/** Turns requests of an agent into changes of one step. Fails if any of them is not possible. */
export async function planModelChanges(
  requests: readonly AgentModelChange[], history: MapHistory, { original, modelFiles, readActions, getGroundHeight }: PlanOptions,
): Promise<ModelChange[]> {
  const models = new Map(currentModels(original, history).map((model) => [model.export_id, model]));
  const files = new Map(modelFiles.map((path) => [path.toLowerCase(), path]));
  let newId = newModelId(history);

  async function groundAt(x: number, z: number): Promise<number> {
    const [sceneX, , sceneZ] = flipZ([x, 0, z]);
    const height = await getGroundHeight(sceneX, sceneZ);
    if (height === null) throw new Error(`The point x ${x}, z ${z} is outside of the map.`);
    return height;
  }

  function findModel(id: number | undefined): AnimatedModel {
    const model = id === undefined ? undefined : models.get(id);
    if (!model) throw new Error(`There is no animated model ${id} on the map. See find_models.`);
    return model;
  }

  /** The action to write to the map. */
  async function chooseAction(path: string, animation: string | undefined): Promise<string> {
    const names = await readActions(path);
    if (animation === undefined) return newModelAction(names);
    if (!names.includes(animation)) {
      throw new Error(`"${normalizePath(path)}" has no animation "${animation}". It has: ${names.join(', ') || 'none'}.`);
    }
    return animation;
  }

  async function add({ path, x, y, z, turn = 0, animation }: AgentModelChange): Promise<AnimatedModel> {
    if (path === undefined || x === undefined || z === undefined) throw new Error('"add" needs path, x and z.');
    const file = files.get(path.toLowerCase().replace(/\\/g, '/'));
    if (file === undefined) throw new Error(`There is no model file "${path}". See find_model_files.`);
    const ground = await groundAt(x, z);
    const model: AnimatedModel = {
      export_id: newId--,
      model_path: file.replace(/\//g, '\\'),
      action: await chooseAction(file, animation),
      pos: [x, y ?? ground, z],
      dir: [0, 0, 1],
      up: [0, 1, 0],
      scale: 1,
    };
    return turnTo(model, turn);
  }

  async function change({ id, x, y, z, turn, animation }: AgentModelChange): Promise<AnimatedModel> {
    const model = findModel(id);
    const pos: Vec3 = [x ?? model.pos[0], y ?? model.pos[1], z ?? model.pos[2]];
    if (x !== undefined || z !== undefined) {
      const ground = await groundAt(pos[0], pos[2]);
      if (y === undefined) pos[1] += ground - await groundAt(model.pos[0], model.pos[2]);
    }
    const action = animation === undefined ? model.action : await chooseAction(model.model_path, animation);
    const moved = { ...model, pos, action };
    return turn === undefined ? moved : turnTo(moved, turn);
  }

  const planned: ModelChange[] = [];
  for (const request of requests) {
    for (const key of ['x', 'y', 'z', 'turn'] as const) {
      // The map stores 32-bit numbers.
      if (request[key] !== undefined && !Number.isFinite(Math.fround(request[key]))) throw new Error(`${key} is not a valid number.`);
    }
    if (request.action === 'delete') {
      const { export_id: id } = findModel(request.id);
      models.delete(id);
      planned.push({ id, model: null });
      continue;
    }
    const model = await (request.action === 'add' ? add(request) : change(request));
    models.set(model.export_id, model);
    planned.push({ id: model.export_id, model });
  }
  return planned;
}
