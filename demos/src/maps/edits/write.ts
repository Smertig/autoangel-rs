import type { AnimatedModel, BuildingEdit } from 'autoangel';
import type { PackageView } from '@shared/package';
import { createPatch, type PatchedFile } from '@shared/util/create-patch';
import { basename, normalizePath } from '@shared/util/path';
import type { AutoangelModule } from '../../types/autoangel';
import { buildingPath } from '../location';
import type { BuildingInfo } from '../worker-protocol';
import { buildingChanges, countModelChanges, currentModels, modelsToWrite, type MapHistory } from './types';

/** The map as it is on the disk. */
export interface MapToWrite {
  name: string;
  ecwld: File;
  ecbsd: File;
  models: readonly AnimatedModel[];
  buildings: readonly BuildingInfo[];
  pkg: PackageView;
}

const readFile = async (file: File) => new Uint8Array(await file.arrayBuffer());

/** Edits of buildings also change their models in the archives, so they are downloaded as a patch. */
export function downloadName({ name, ecwld }: Pick<MapToWrite, 'name' | 'ecwld'>, history: MapHistory): string {
  return buildingChanges(history).size > 0 ? `${name}.patch` : ecwld.name;
}

/** Writes the map with the edits in effect, and gives the files that differ, by paths in the client's folder. */
export async function editFiles(wasm: AutoangelModule, map: MapToWrite, history: MapHistory): Promise<PatchedFile[]> {
  const { name, pkg } = map;
  const [ecwld, ecbsd] = await Promise.all([readFile(map.ecwld), readFile(map.ecbsd)]);
  const world = countModelChanges(history) > 0
    ? wasm.replaceAnimatedModels(ecwld, modelsToWrite(currentModels(map.models, history)))
    : ecwld;

  const changed = buildingChanges(history);
  const folder = `litmodels/${name}/`;
  const taken = new Set(map.buildings.map((building) => normalizePath(buildingPath(name, building))));
  const isTaken = (path: string) => taken.has(path) || pkg.resolve(path) !== null;
  /** A free name for a copy of a model, in the folder of the map. */
  const newPath = (file: string): string => {
    const stem = basename(normalizePath(file)).replace(/\.bmd$/, '');
    let number = 1;
    while (isTaken(`${folder}${stem}_${number}.bmd`)) number++;
    const path = `${stem}_${number}.bmd`;
    taken.add(folder + path);
    return path;
  };
  const readModel = async (path: string) => {
    const data = await pkg.read(path);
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
    const { file, pos, dir, up, reflect, refract } = building;
    const bmd = await readModel(file);
    if (id < 0) return { type: 'add', path: newPath(file), bmd, pos, orientation: { dir, up }, reflect, refract };
    const new_path = owners.get(normalizePath(file))! > 1 ? newPath(file) : undefined;
    return { type: 'move', export_id: id, bmd, pos, orientation: { dir, up }, new_path };
  }));
  const edited = wasm.editBuildings(world, ecbsd, edits);

  const files: PatchedFile[] = [
    { path: `maps/${name}/${name}.ecwld`, before: ecwld, after: edited.ecwld },
    { path: `maps/${name}/${name}.ecbsd`, before: ecbsd, after: edited.ecbsd },
  ]
    .filter(({ before, after }) => before.length !== after.length || before.some((byte, i) => byte !== after[i]))
    .map(({ path, before, after }) => ({ path, before: async () => before, after: async () => after }));
  for (const { path: file, data, is_new } of edited.bmds) {
    const path = folder + normalizePath(file);
    files.push({ path, before: is_new ? null : () => readModel(path), after: async () => data });
  }
  return files;
}

/** The file to download. */
export async function writeEdits(wasm: AutoangelModule, map: MapToWrite, history: MapHistory): Promise<Blob> {
  if (buildingChanges(history).size === 0) {
    const edited = wasm.replaceAnimatedModels(
      await readFile(map.ecwld), modelsToWrite(currentModels(map.models, history)),
    );
    return new Blob([edited as Uint8Array<ArrayBuffer>]);
  }
  const files = await editFiles(wasm, map, history);
  const steps = history.steps.slice(0, history.position).map(({ title }) => `- ${title}`);
  return createPatch(wasm, files.sort((a, b) => (a.path < b.path ? -1 : 1)), steps.join('\n'));
}
