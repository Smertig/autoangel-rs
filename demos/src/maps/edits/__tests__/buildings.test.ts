import * as autoangel from 'autoangel';
import wasmData from 'autoangel/autoangel_bg.wasm?url&inline';
import { beforeAll, describe, expect, it } from 'vitest';
import { EMPTY_PACKAGE_VIEW } from '@shared/package';
import { normalizePath } from '@shared/util/path';
import building from '../../../../../test_data/models/bmd/v4_litmodel_268.bmd?url&inline';
import type { AutoangelModule } from '../../../types/autoangel';
import type { EditedBuilding } from '../../worker-protocol';
import { measure, planBuildingChanges, type AgentBuildingChange } from '../agentBuildings';
import { countChanges, createBuilding, createModel, currentBuildings, footOf, NO_HISTORY, type MapHistory } from '../types';
import { editFiles, writeEdits, type MapToWrite } from '../write';

const wasm = autoangel as unknown as AutoangelModule;
/** Its lowest point is its origin. */
let BUILDING: Uint8Array;
const PATHS = ['litmodels/hill/gate.bmd', 'litmodels/hill/gate_1.bmd', 'litmodels/valley/hut.bmd'];

const words = (...values: number[]) => new Uint8Array(new Uint32Array(values).buffer);
const float = (value: number) => new Uint32Array(new Float32Array([value]).buffer)[0];

/** A map of one block, 256 meters wide, with buildings 1, 2, … that stand at [20 * i, 60, 0]. */
function createMap(paths: string[]): [ecwld: Uint8Array<ArrayBuffer>, ecbsd: Uint8Array<ArrayBuffer>] {
  const shared = [...words(0x42534446, 12, ...new Array<number>(16).fill(0))];
  const refs = paths.flatMap((path, i) => {
    const offset = shared.length;
    shared.push(...words(...[i * 20, 60, 0, 0, 0, 1, 0, 1, 0].map(float), 1, path.length));
    shared.push(...new TextEncoder().encode(path));
    return [i + 1, offset];
  });
  const end = 164 + 4 * refs.length;
  const header = [0x45435744, 12, ...[256, 256, 256].map(float), 1, 1, 1, 1, end, end, ...new Array<number>(18).fill(0)];
  return [
    words(...header, 120, 0, 0, 0, 0, paths.length, 0, 0, 0, 0, 0, 0, ...refs), new Uint8Array(shared),
  ];
}

let map: MapToWrite & { ecwld: File; ecbsd: File };
/** With the gate twice: buildings 1 and 2. */
beforeAll(async () => {
  autoangel.initSync({ module: await (await fetch(wasmData)).arrayBuffer() });
  BUILDING = new Uint8Array(await (await fetch(building)).arrayBuffer());
  const files = createMap(['gate.lmd', 'gate.lmd', 'tower.lmd']);
  const scene = autoangel.parseMapScene(...files);
  const [ecwld, ecbsd] = files.map((data, i) => new File([data], `hill.${['ecwld', 'ecbsd'][i]}`));
  map = {
    name: 'hill', ecwld, ecbsd, models: scene.animated_models, effects: scene.effects,
    buildings: scene.buildings.map(({ export_id: id, model_path: path, pos: [x, y, z], reflect, refract }) =>
      ({ id, path, pos: [x, y, -z], reflect, refract })),
    // Of a host, whose files are not known by it.
    pkg: { ...EMPTY_PACKAGE_VIEW, resolve: normalizePath, read: async () => BUILDING.slice() },
    buildingFiles: [...PATHS, 'litmodels/hill/tower.bmd'],
  };
});

const bytes = async (file: Blob) => new Uint8Array(await file.arrayBuffer());

/** The ground is as high as x. */
async function plan(history: MapHistory, ...requests: AgentBuildingChange[]): Promise<MapHistory> {
  const buildings = await planBuildingChanges(requests, history, {
    map: 'hill', original: map.buildings, files: PATHS,
    readModel: async () => autoangel.parseBmd(BUILDING),
    getGroundHeight: async (x) => (Math.abs(x) <= 128 ? x : null),
  });
  const steps = [...history.steps.slice(0, history.position), { at: 0, title: 'Build', changes: [], buildings }];
  return { steps, position: steps.length };
}
const shown = (history: MapHistory) =>
  currentBuildings(map.buildings, history).map(({ id, pos, edited }) => [id, pos, edited?.file]);

describe('buildings', () => {
  it('stand on the ground as before, and copies do so too', async () => {
    const history = await plan(
      NO_HISTORY,
      { action: 'change', id: 2, x: 30 },
      { action: 'add', path: 'LitModels\\hill\\Gate.bmd', x: 50, z: 5 },
      { action: 'add', path: 'litmodels/valley/hut.bmd', x: 7, z: 5, turn: 90 },
      { action: 'delete', id: 3 },
    );
    expect(shown(history)).toEqual([
      [1, [0, 60, -0], undefined],
      // It was 40 meters above the ground.
      [2, [30, 70, 0], 'litmodels/hill/gate.bmd'],
      [-1, [50, 110, -5], 'litmodels/hill/gate.bmd'],
      [-2, [7, expect.closeTo(7), -5], 'litmodels/valley/hut.bmd'],
    ]);
    expect(countChanges(history)).toBe(4);
    const without = await plan(history, { action: 'delete', id: -2 }, { action: 'change', id: -1, y: 5 });
    expect(shown(without)).toHaveLength(3);
    expect(countChanges(without)).toBe(3);
  });

  it.each([
    [{ action: 'add', path: 'litmodels/hill/house.bmd', x: 1, z: 1 }, 'no building file'],
    [{ action: 'add', path: PATHS[0], x: 1 }, 'needs path, x and z'],
    [{ action: 'change', id: 9 }, 'no building 9'],
    [{ action: 'change', id: 1, x: 500 }, 'outside of the map'],
    [{ action: 'change', id: 1, turn: NaN }, 'turn is not a valid number'],
    [{ action: 'change', id: 1, size: 0 }, 'size has to be greater than 0'],
  ] satisfies [AgentBuildingChange, string][])('rejects %j', async (request, message) => {
    await expect(plan(NO_HISTORY, request)).rejects.toThrow(message);
  });

  it('are written as a patch of the map and of their models', async () => {
    const history = await plan(
      NO_HISTORY,
      { action: 'change', id: 2, x: 30, turn: 90 },
      { action: 'change', id: 3, x: 50 },
      { action: 'add', path: 'litmodels/hill/gate.bmd', x: -50, z: 5 },
      { action: 'delete', id: 1 },
    );
    const patch = autoangel.Patch.parse(await bytes(await writeEdits(wasm, map, history)));
    expect(patch.description).toMatch(/^- Build\n/);
    expect(patch.files().map(({ path, old_hash }) => [path, old_hash === undefined])).toEqual([
      // The gate is shared, and the archive already has `gate_1.bmd`.
      ['litmodels/hill/gate_2.bmd', true],
      ['litmodels/hill/gate_3.bmd', true],
      ['litmodels/hill/tower.bmd', false],
      ['maps/hill/hill.ecbsd', false],
      ['maps/hill/hill.ecwld', false],
    ]);
    const [ecbsd, ecwld] = await Promise.all([map.ecbsd, map.ecwld].map(async (file) =>
      patch.apply(`maps/hill/${file.name}`, await bytes(file))!));
    const scene = autoangel.parseMapScene(ecwld, ecbsd);
    const buildings = scene.buildings.map((b) => [b.pos, b.model_path, b.reflect]);
    expect(buildings).toHaveLength(3);
    expect(buildings).toEqual(expect.arrayContaining([
      [[30, 70, 0], expect.stringContaining('gate_'), true],
      [[50, 70, 0], 'tower.bmd', true],
      [[-50, 10, 5], expect.stringContaining('gate_'), true],
    ]));
    for (const { model_path, pos } of scene.buildings) {
      const path = `litmodels/hill/${model_path}`;
      const model = autoangel.parseBmd(patch.apply(path, path.includes('gate') ? undefined : BUILDING)!);
      expect(model.pos).toEqual(pos);
      expect(model.dir[0]).toBeCloseTo(pos[0] === 30 ? 1 : 0);
    }
  });

  it('grow where they stand, also in the patch', async () => {
    const history = await plan(
      NO_HISTORY, { action: 'change', id: 3, size: 2 }, { action: 'add', path: PATHS[2], x: 7, z: 5, size: 3 },
    );
    const { scale } = autoangel.parseBmd(BUILDING);
    const edited = currentBuildings(map.buildings, history).flatMap(({ edited }) => edited ?? []);
    const foot = (pose: EditedBuilding) => footOf(measure(autoangel.parseBmd(BUILDING), pose))!;
    foot(edited[0]).forEach((v, i) => expect(v).toBeCloseTo(foot({ ...edited[0], size: 1, pos: [40, 60, 0] })[i], 3));
    expect(foot(edited[1])[1]).toBeCloseTo(7, 3);

    const patch = autoangel.Patch.parse(await bytes(await writeEdits(wasm, map, history)));
    const sizes = ['litmodels/hill/tower.bmd', 'litmodels/hill/hut_1.bmd'].map((path) =>
      autoangel.parseBmd(patch.apply(path, path.includes('tower') ? BUILDING : undefined)!).scale[0] / scale[0]);
    expect(sizes).toEqual([expect.closeTo(2), expect.closeTo(3)]);
  });

  it('keep their size when copied, and move though their origin is far away', async () => {
    const readModel = async () => {
      const model = autoangel.parseBmd(BUILDING);
      for (const mesh of model.meshes) mesh.positions = mesh.positions.map(([x, y, z]) => [x + 100, y, z]);
      return model;
    };
    const buildings = await planBuildingChanges([
      // To stay in place, its origin would leave the map.
      { action: 'change', id: 1, x: 10, turn: 90, size: 4 },
      { action: 'add', path: PATHS[0], x: 20, z: 5 },
    ], NO_HISTORY, {
      map: 'hill', original: map.buildings.filter(({ id }) => id === 1), files: PATHS, readModel,
      getGroundHeight: async (x) => (Math.abs(x) <= 128 ? x : null),
    });
    expect(buildings.map(({ building }) => building)).toMatchObject([
      { pos: [10, expect.closeTo(70, 3), expect.closeTo(0)], size: 4, dir: [expect.closeTo(1), 0, expect.closeTo(0)] },
      { pos: [20, expect.closeTo(80, 3), 5], size: 4 },
    ]);
  });

  it('are not touched by a patch with a model', async () => {
    const model = createModel(-1, 'models/lion.ecm', '', [10, 5, -20], [10, 5, 0]);
    const history = { steps: [{ at: 0, title: 'Added lion.ecm', changes: [{ id: -1, model }] }], position: 1 };
    const patch = autoangel.Patch.parse(await bytes(await writeEdits(wasm, map, history)));
    expect(patch.files().map(({ path }) => path)).toEqual(['maps/hill/hill.ecwld']);
    const ecwld = patch.apply('maps/hill/hill.ecwld', await bytes(map.ecwld))!;
    const scene = autoangel.parseMapScene(ecwld, await bytes(map.ecbsd));
    expect(scene.animated_models).toMatchObject([{ model_path: 'models\\lion.ecm', pos: [10, 5, 20] }]);
    expect(scene.buildings).toHaveLength(3);

    // A map whose buildings cannot be changed.
    const ecbsd = await bytes(map.ecbsd);
    ecbsd[20] = 1;
    const other = { ...map, ecbsd: new File([ecbsd], 'hill.ecbsd') };
    expect((await editFiles(wasm, other, history)).map(({ path }) => path)).toEqual(['maps/hill/hill.ecwld']);
    const moved = await plan(NO_HISTORY, { action: 'change', id: 3, x: 50 });
    await expect(editFiles(wasm, other, moved)).rejects.toThrow();
  });

  it('leave the map as it is when nothing differs in the end', async () => {
    const history = await plan(NO_HISTORY, { action: 'add', path: PATHS[2], x: 1, z: 1 }, { action: 'delete', id: -1 });
    expect(await editFiles(wasm, map, history)).toEqual([]);
  });
});

it('puts the files of an imported model in the patch, unless the client has them', async () => {
  const path = 'litmodels/import/1/castle.bmd';
  const texture = normalizePath(autoangel.parseBmd(BUILDING).meshes[0].texture_map);
  const history: MapHistory = {
    steps: [{
      at: 0, title: 'Imported', changes: [], buildings: [{ id: -1, building: { ...createBuilding(path, [1, 2, 3]), size: 2 } }],
      files: [{ path, data: new Blob([BUILDING.slice()]) }, { path: texture, data: new Blob(['dds']) }],
    }],
    position: 1,
  };
  const newFiles = async (pkg: MapToWrite['pkg']) =>
    (await editFiles(wasm, { ...map, pkg }, history)).filter(({ before }) => !before);
  const [bmd, dds, ...rest] = await newFiles(EMPTY_PACKAGE_VIEW);
  expect(rest).toEqual([]);
  expect(bmd.path).toBe('litmodels/hill/castle_1.bmd');
  const original = autoangel.parseBmd(BUILDING);
  expect(autoangel.parseBmd(await bmd.after!() as Uint8Array)).toMatchObject({ pos: [1, 2, 3], scale: original.scale.map((v) => v * 2) });
  expect([dds.path, new TextDecoder().decode(await dds.after!())]).toEqual([texture, 'dds']);
  const client = { ...EMPTY_PACKAGE_VIEW, read: async (file: string) => (file === texture ? new Uint8Array(1) : null) };
  expect((await newFiles(client)).map((file) => file.path)).toEqual([bmd.path]);
  // Without the step, the files are gone too.
  expect(await editFiles(wasm, { ...map, pkg: EMPTY_PACKAGE_VIEW }, { ...history, position: 0 })).toEqual([]);
});
