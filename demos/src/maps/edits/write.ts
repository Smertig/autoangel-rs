import type { AnimatedModel, BuildingEdit, Effect } from 'autoangel';
import type { PackageView } from '@shared/package';
import { createPatch, type PatchedFile } from '@shared/util/create-patch';
import { basename, normalizePath } from '@shared/util/path';
import type { AutoangelModule } from '../../types/autoangel';
import { fetchMapFile } from '../client-files';
import { bmdTransform } from '../game-space';
import { buildingPath } from '../location';
import type { BuildingInfo } from '../worker-protocol';
import { addedFiles, withAddedFiles } from './files';
import {
  buildingChanges, countEffectChanges, countModelChanges, currentEffects, currentModels, modelsToWrite, type MapHistory,
} from './types';

/** The map without the edits. */
export interface MapToWrite {
  name: string;
  ecwld: File | string;
  ecbsd: File | string;
  models: readonly AnimatedModel[];
  effects: readonly Effect[];
  buildings: readonly BuildingInfo[];
  pkg: PackageView;
  /** Of all maps; `pkg` of a host does not know which files it has. */
  buildingFiles: readonly string[];
}

const readFile = async (file: File | string) => new Uint8Array(await (await fetchMapFile(file)).arrayBuffer());

/** Writes the map with the edits in effect, and gives the files that differ, by paths in the client's folder. */
export async function editFiles(wasm: AutoangelModule, map: MapToWrite, history: MapHistory): Promise<PatchedFile[]> {
  const { name, pkg } = map;
  const [ecwld, ecbsd] = await Promise.all([readFile(map.ecwld), readFile(map.ecbsd)]);
  let world: Uint8Array = ecwld;
  if (countModelChanges(history) > 0) {
    world = wasm.replaceAnimatedModels(world, modelsToWrite(currentModels(map.models, history)));
  }
  if (countEffectChanges(history) > 0) world = wasm.replaceEffects(world, [...currentEffects(map.effects, history)]);

  const changed = buildingChanges(history);
  const folder = `litmodels/${name}/`;
  const taken = new Set([
    ...map.buildings.map((building) => buildingPath(name, building)),
    ...map.buildingFiles,
  ].map(normalizePath));
  /** A free name for a copy of a model, in the folder of the map. */
  const newPath = (file: string): string => {
    const stem = basename(normalizePath(file)).replace(/\.bmd$/, '');
    let number = 1;
    while (taken.has(`${folder}${stem}_${number}.bmd`)) number++;
    const path = `${stem}_${number}.bmd`;
    taken.add(folder + path);
    return path;
  };
  const added = addedFiles(history);
  const edited = withAddedFiles(pkg, () => added);
  const readModel = async (path: string) => {
    const data = await edited.read(path);
    if (!data) throw new Error(`The archives have no ${path}.`);
    return data;
  };

  // Models that several buildings share are copied when one of them moves.
  const owners = new Map<string, number>();
  for (const building of map.buildings) {
    const path = normalizePath(buildingPath(name, building));
    owners.set(path, (owners.get(path) ?? 0) + 1);
  }
  const edits = await Promise.all([...changed].map(async ([id, building]): Promise<BuildingEdit> => {
    if (!building) return { type: 'delete', export_id: id };
    const { file, reflect, refract } = building;
    const transform = bmdTransform(building);
    const bmd = await readModel(file);
    if (id < 0) return { type: 'add', path: newPath(file), bmd, ...transform, reflect, refract };
    const new_path = owners.get(normalizePath(file))! > 1 ? newPath(file) : undefined;
    return { type: 'move', export_id: id, bmd, ...transform, new_path };
  }));
  // Maps of some versions can only have their models and effects changed.
  const result = edits.length > 0 ? wasm.editBuildings(world, ecbsd, edits) : { ecwld: world, ecbsd, bmds: [] };

  const files: PatchedFile[] = [
    { path: `maps/${name}/${name}.ecwld`, before: ecwld, after: result.ecwld },
    { path: `maps/${name}/${name}.ecbsd`, before: ecbsd, after: result.ecbsd },
  ]
    .filter(({ before, after }) => before.length !== after.length || before.some((byte, i) => byte !== after[i]))
    .map(({ path, before, after }) => ({ path, before: async () => before, after: async () => after }));
  const textures = new Set<string>();
  for (const { path: file, data, is_new } of result.bmds) {
    const path = folder + normalizePath(file);
    if (added.size > 0) wasm.parseBmd(data).meshes.forEach((mesh) => textures.add(normalizePath(mesh.texture_map)));
    files.push({ path, before: is_new ? null : () => readModel(path), after: async () => data });
  }
  for (const path of textures) {
    const file = added.get(path);
    // The client may have it since an earlier import of the same model.
    if (!file || await pkg.read(path)) continue;
    files.push({ path, before: null, after: async () => new Uint8Array(await file.arrayBuffer()) });
  }
  return files;
}

/** A patch with the edits: besides the files of the map, those of buildings change models in the archives. */
export async function writeEdits(wasm: AutoangelModule, map: MapToWrite, history: MapHistory): Promise<Blob> {
  const files = await editFiles(wasm, map, history);
  const steps = history.steps.slice(0, history.position).map(({ title }) => `- ${title}`);
  return createPatch(wasm, files.sort((a, b) => (a.path < b.path ? -1 : 1)), steps.join('\n'));
}
