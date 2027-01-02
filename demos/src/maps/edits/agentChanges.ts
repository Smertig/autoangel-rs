import type { AnimatedModel } from 'autoangel';
import { normalizePath } from '@shared/util/path';
import { newModelAction } from '../model-actions';
import { checkNumbers, createGroundAt, movePos, type AgentPlace } from './agentPlaces';
import { newModelId, currentModels, turnTo, type MapHistory, type ModelChange } from './types';

/** What an agent asks for, in the game's coordinates. */
export interface AgentModelChange extends AgentPlace {
  action: 'add' | 'change' | 'delete';
  id?: number;
  path?: string;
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
  let nextId = newModelId(history);

  const groundAt = createGroundAt(getGroundHeight);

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
      export_id: nextId--,
      model_path: file.replace(/\//g, '\\'),
      action: await chooseAction(file, animation),
      pos: [x, y ?? ground, z],
      dir: [0, 0, 1],
      up: [0, 1, 0],
      scale: 1,
    };
    return turnTo(model, turn);
  }

  async function change({ id, turn, animation, ...place }: AgentModelChange): Promise<AnimatedModel> {
    const model = findModel(id);
    const pos = await movePos(model.pos, place, groundAt);
    const action = animation === undefined ? model.action : await chooseAction(model.model_path, animation);
    const moved = { ...model, pos, action };
    return turn === undefined ? moved : turnTo(moved, turn);
  }

  const planned: ModelChange[] = [];
  for (const request of requests) {
    checkNumbers(request);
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
