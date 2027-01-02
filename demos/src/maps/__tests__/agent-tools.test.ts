import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AnimatedModel, BmdModel } from 'autoangel';
import { createMapsAgentTools, type ShownMap } from '../agent-tools';
import { currentModels, type MapHistory } from '../edits/types';
import type { CameraView } from '../map-camera';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const CASTLE = 'litmodels/import/1/castle.bmd';
const HORSE: AnimatedModel = {
  export_id: 40, model_path: 'Models\\马\\Horse.ecm', action: 'rest', pos: [10, 7, 4], dir: [1, 0, 0], up: [0, 1, 0], scale: 1,
};

function setup() {
  let view: CameraView = { eye: [0, 50, 100], target: [0, 0, 0] };
  const shown: ShownMap = {
    buildings: [
      { id: 12, path: '城门\\Gate.bmd', pos: [0, 5, -100], reflect: false, refract: false },
      { id: 2, path: '塔\\Tower.bmd', pos: [30, 5, -100], reflect: true, refract: false },
      { id: 7, path: '塔\\gate tower.bmd', pos: [4, 5, -103], reflect: false, refract: false },
    ],
    selectedId: 2,
    getView: () => view,
    setView: (next) => { view = next; },
    showBuilding: vi.fn(),
    getBounds: (id) => (id === 7 ? { min: [1, 4, -105], max: [6, 9, -100] } : null),
    getGroundHeight: async (x, z) => (x === 3 && z === -4 ? 12.345 : null),
    models: [HORSE],
    selectedModelId: 40,
    getModelBounds: () => ({ min: [9, 7, -5], max: [11, 9, -3] }),
    edits: null,
    isBusy: () => false,
    container: {} as HTMLElement,
  };
  const page = {
    getMaps: () => ['hill', 'world'],
    getOpenMap: vi.fn<() => string | null>(() => 'hill'),
    openMap: vi.fn(),
    getShownMap: vi.fn<() => ShownMap | null>(() => shown),
    mayEdit: () => false,
  };
  vi.stubGlobal('document', { hidden: false });
  const tools = createMapsAgentTools(page);
  const call = async (name: string, input: Record<string, unknown> = {}) =>
    tools.find((tool) => tool.name === name)!.execute(input, { signal: new AbortController().signal });
  const find = async (input: Record<string, unknown>) => {
    const { buildings, hasMore } = await call('find_buildings', input) as {
      buildings: Array<{ id: number }>; hasMore: boolean;
    };
    return [buildings.map(({ id }) => id), hasMore];
  };
  return { page, shown, call, find };
}

describe('createMapsAgentTools', () => {
  it('tells what the tab shows, in the game\'s coordinates', async () => {
    const { page, call } = setup();
    expect(await call('list_maps')).toEqual({
      maps: ['hill', 'world'],
      openMap: {
        name: 'hill',
        opening: false,
        camera: { eye: [0, 50, -100], target: [0, 0, 0] },
        selectedBuilding: { id: 2, path: 'litmodels/hill/塔/Tower.bmd', position: [30, 5, 100] },
        selectedModel: { id: 40, path: 'models/马/horse.ecm', position: [10, 7, 4], turn: 90 },
      },
    });
    page.getShownMap.mockReturnValue(null);
    expect(await call('list_maps')).toMatchObject({ openMap: { name: 'hill', opening: true, camera: null } });
    page.getOpenMap.mockReturnValue(null);
    expect(await call('list_maps')).toMatchObject({ openMap: null });
  });

  it('finds buildings by parts of the path, the exact ID first, page by page', async () => {
    const { find } = setup();
    expect(await find({ query: 'TOWER 塔\\' })).toEqual([[2, 7], false]);
    expect(await find({ query: '7' })).toEqual([[7], false]);
    expect(await find({ limit: 2 })).toEqual([[12, 2], true]);
    expect(await find({ limit: 2, offset: 2 })).toEqual([[7], false]);
    expect(await find({ query: 'palace' })).toEqual([[], false]);
  });

  it('finds buildings around a point, the nearest first', async () => {
    const { shown, call, find } = setup();
    expect(await find({ near: { x: 4, z: 103, radius: 10 } })).toEqual([[7, 12], false]);
    expect(await find({ near: { x: 4, z: 103, radius: 10 }, query: '城门' })).toEqual([[12], false]);
    // The exact position counts, and not the rounded one.
    shown.buildings[0].pos = [0.04, 5, -100];
    expect(await find({ near: { x: 0, z: 100, radius: 0.01 } })).toEqual([[], false]);
    expect(await call('find_buildings', { near: { x: 0, z: 100, radius: 5 }, query: '12' }))
      .toMatchObject({ buildings: [{ id: 12, distance: 0 }] });
  });

  it('measures loaded buildings and the ground in the game\'s coordinates', async () => {
    const { call } = setup();
    const { buildings } = await call('find_buildings', { query: 'tower' }) as { buildings: unknown[] };
    expect(buildings[0]).not.toHaveProperty('bounds');
    expect(buildings[1]).toMatchObject({ id: 7, bounds: { min: [1, 4, 100], max: [6, 9, 105] } });
    expect(await call('get_ground_height', { x: 3, z: 4 })).toEqual({ height: 12.35 });
    await expect(call('get_ground_height', { x: 3, z: -4 })).rejects.toThrow('outside of the map');
  });

  it('finds animated models', async () => {
    const { call } = setup();
    const horse = { id: 40, path: 'models/马/horse.ecm', position: [10, 7, 4], turn: 90, bounds: { min: [9, 7, 3], max: [11, 9, 5] } };
    expect(await call('find_models', { query: '马' })).toEqual({ models: [horse], hasMore: false });
    expect(await call('find_models', { near: { x: 10, z: 0, radius: 5 } })).toMatchObject({ models: [{ id: 40, distance: 4 }] });
    expect(await call('find_models', { query: 'lion' })).toEqual({ models: [], hasMore: false });
  });

  it('opens only maps and shows only buildings that exist', async () => {
    const { page, shown, call } = setup();
    await call('open_map', { name: 'World' });
    expect(page.openMap).toHaveBeenCalledWith('world');
    await expect(call('open_map', { name: 'moon' })).rejects.toThrow('There is no map "moon"');
    await call('show_building', { id: 7 });
    expect(shown.showBuilding).toHaveBeenCalledWith(7);
    await expect(call('show_building', { id: 1 })).rejects.toThrow('There is no building 1');
  });

  it('moves the camera in the game\'s coordinates', async () => {
    const { shown, call } = setup();
    expect(await call('set_camera', { eye: [1, 20, 3], target: [4, 5, 6] }))
      .toEqual({ camera: { eye: [1, 20, 3], target: [4, 5, 6] } });
    expect(shown.getView()).toEqual({ eye: [1, 20, -3], target: [4, 5, -6] });
  });

  it('does not go on with another map opened meanwhile', async () => {
    vi.useFakeTimers();
    const { page, shown, call } = setup();
    shown.isBusy = () => true;
    shown.container = { querySelectorAll: () => [] } as unknown as HTMLElement;
    const picture = expect(call('screenshot')).rejects.toThrow('The map "hill" is no longer open');
    page.getShownMap.mockReturnValueOnce(null);
    const building = expect(call('show_building', { id: 7 })).rejects.toThrow('The map "hill" is no longer open');
    await vi.advanceTimersByTimeAsync(20);
    page.getOpenMap.mockReturnValue('world');
    await vi.advanceTimersByTimeAsync(100);
    await Promise.all([picture, building]);
    expect(shown.showBuilding).not.toHaveBeenCalled();
  });

  it('waits for the map to open, but not longer than a call may take', async () => {
    vi.useFakeTimers();
    const { page, shown, find } = setup();
    page.getShownMap.mockReturnValue(null);
    const found = find({ query: 'gate.bmd' });
    await vi.advanceTimersByTimeAsync(3000);
    page.getShownMap.mockReturnValue(shown);
    await vi.advanceTimersByTimeAsync(100);
    expect(await found).toEqual([[12], false]);

    page.getShownMap.mockReturnValue(null);
    const late = expect(find({})).rejects.toThrow('still opening');
    await vi.advanceTimersByTimeAsync(30_000);
    await late;
    page.getOpenMap.mockReturnValue(null);
    await expect(find({})).rejects.toThrow('No map is open');
  });
});

/** A map whose ground is as high as x, 100 meters wide. */
function setupEdits() {
  let history: MapHistory = { steps: [], position: 0 };
  const { page, shown } = setup();
  const edits = {
    api: {
      editing: false,
      get history() { return history; },
      change: async (make: (history: MapHistory) => Promise<MapHistory>) => { history = await make(history); },
    },
    original: { name: 'hill', models: [HORSE], buildings: shown.buildings },
    modelFiles: ['models/npc/狮子/lion.ecm', 'models/npc/cat.ecm'],
    readActions: async (path: string) => (path.includes('lion') ? ['跳', '站立'] : path.includes('cat') ? [] : ['rest', 'run']),
    buildingFiles: [],
    readBuilding: async () => { throw new Error('No buildings'); },
    importBuilding: async (files: File[]) => ({
      name: 'castle', path: CASTLE, files: [{ path: CASTLE, data: files[0] }], missing: ['stone.png'],
      model: {
        scale: [1, 1, 1], pos: [0, 0, 0], dir: [0, 0, 1], up: [0, 1, 0],
        meshes: [{
          texture_map: '', color: [1, 1, 1], positions: [[-1, 0, -2], [1, 3, 2]], normals: [[0, 1, 0], [0, 1, 0]],
          uvs: [[0, 0], [0, 0]], day_colors: [0, 0], night_colors: [0, 0], indices: [0, 1, 1],
        }],
      } as unknown as BmdModel,
    }),
    check: async () => {},
  };
  shown.edits = edits;
  shown.getGroundHeight = async (x, z) => (Math.abs(x) <= 50 && Math.abs(z) <= 50 ? x : null);
  const mayEdit = vi.fn(() => true);
  const tools = createMapsAgentTools({ ...page, mayEdit });
  const call = async (name: string, input: Record<string, unknown> = {}) =>
    tools.find((tool) => tool.name === name)!.execute(input, { signal: new AbortController().signal });
  const change = (...changes: object[]) => call('change_models', { title: 'Did\nit', changes });
  return {
    page, mayEdit, call, change, edits,
    steps: () => history.steps,
    models: () => currentModels([HORSE], history).map((m) => [m.export_id, ...m.pos]),
    addUserStep: () => {
      history = { steps: [...history.steps, { at: 0, title: 'Mine', changes: [] }], position: history.position + 1 };
    },
  };
}

describe('tools that change maps', () => {
  it('import a model as a building on the ground', async () => {
    const { call, steps } = setupEdits();
    const castle = { title: 'Build', files: [{ name: 'castle.obj', text: 'v 0 0 0' }], x: 20, z: 30 };
    expect(await call('import_building', { ...castle, size: 2 })).toEqual({
      building: {
        id: -1, path: CASTLE, position: [20, 20, 30], turn: 0, size: 2, bounds: { min: [18, 20, 26], max: [22, 26, 34] },
      },
      missingFiles: ['stone.png'],
    });
    const [{ files }] = steps();
    expect(files![0].path).toBe(CASTLE);
    expect(await files![0].data.text()).toBe('v 0 0 0');
    await expect(call('import_building', { ...castle, size: 0 })).rejects.toThrow('size has to be greater');
    await expect(call('import_building', { ...castle, x: 90 })).rejects.toThrow('outside of the map');
    expect(steps()).toHaveLength(1);
  });

  it('add, move and delete models as one step', async () => {
    const { call, change, models } = setupEdits();
    expect(await call('find_model_files', { query: '狮子 ecm' })).toEqual({ files: ['models/npc/狮子/lion.ecm'], hasMore: false });
    expect(await change(
      { action: 'add', path: 'models/npc/狮子/lion.ecm', x: 20, z: 30, turn: 270 },
      { action: 'add', path: 'Models\\npc\\cat.ecm', x: 21, y: 80, z: 30 },
      // It was 3 meters below the ground.
      { action: 'change', id: 40, x: 15 },
    )).toEqual({ models: [
      { id: -1, path: 'models/npc/狮子/lion.ecm', position: [20, 20, 30], turn: 270, animation: '站立', animations: ['跳', '站立'] },
      { id: -2, path: 'models/npc/cat.ecm', position: [21, 80, 30], turn: 0, animation: null, animations: [] },
      { id: 40, path: 'models/马/horse.ecm', position: [15, 12, 4], turn: 90, animation: 'rest', animations: ['rest', 'run'] },
    ] });
    expect(await call('list_maps')).toMatchObject({ openMap: { edits: {
      editing: false, changesAllowed: true, changedModels: 3, lastStep: { title: 'Did it', byAgent: true },
    } } });
    await change({ action: 'delete', id: -1 }, { action: 'change', id: 40, turn: 10 });
    expect(models()).toEqual([[40, 15, 12, 4], [-2, 21, 80, 30]]);
    expect(await call('undo_change')).toEqual({ undone: 'Did it' });
    expect(models()).toHaveLength(3);
  });

  it('choose the animation', async () => {
    const { change } = setupEdits();
    expect(await change(
      { action: 'add', path: 'models/npc/狮子/lion.ecm', x: 20, z: 30, animation: '跳' },
      { action: 'change', id: 40, animation: 'run' },
    )).toMatchObject({ models: [{ id: -1, animation: '跳' }, { id: 40, position: [10, 7, 4], animation: 'run' }] });
  });

  it.each([
    ['an unknown animation', { action: 'change', id: 40, animation: 'fly' }, 'no animation "fly". It has: rest, run.'],
    ['an unknown file', { action: 'add', path: 'models/dog.ecm', x: 1, z: 1 }, 'no model file "models/dog.ecm"'],
    ['no place', { action: 'add', path: 'models/npc/cat.ecm', x: 1 }, 'needs path, x and z'],
    ['a place outside', { action: 'add', path: 'models/npc/cat.ecm', x: 51, z: 1 }, 'outside of the map'],
    ['a move outside', { action: 'change', id: 40, z: 60 }, 'outside of the map'],
    ['a wrong number', { action: 'change', id: 40, turn: Infinity }, 'turn is not a valid number'],
    ['an unknown model', { action: 'delete', id: 2 }, 'no animated model 2'],
  ])('change nothing for %s', async (_, wrong, message) => {
    const { change, models } = setupEdits();
    await expect(change({ action: 'add', path: 'models/npc/cat.ecm', x: 1, z: 1 }, wrong))
      .rejects.toThrow(message);
    expect(models()).toEqual([[40, 10, 7, 4]]);
  });

  it('need the permission until the end, and the same map', async () => {
    const { page, mayEdit, change, models } = setupEdits();
    const remove = { action: 'delete', id: 40 };
    mayEdit.mockReturnValueOnce(false);
    await expect(change(remove)).rejects.toThrow('Let agents change files');
    mayEdit.mockReturnValueOnce(true).mockReturnValueOnce(false);
    await expect(change(remove)).rejects.toThrow('Let agents change files');
    const late = expect(change(remove)).rejects.toThrow('no longer open');
    page.getOpenMap.mockReturnValue('world');
    await late;
    page.getOpenMap.mockReturnValue('hill');
    // The same map is opened anew.
    const reopened = expect(change(remove)).rejects.toThrow('closed');
    page.getShownMap.mockReturnValue(null);
    await reopened;
    expect(models()).toHaveLength(1);
  });

  it('do not undo steps of the user', async () => {
    const { call, change, addUserStep } = setupEdits();
    await expect(call('undo_change')).rejects.toThrow('nothing to undo');
    await change({ action: 'delete', id: 40 });
    addUserStep();
    await expect(call('undo_change')).rejects.toThrow('made by the user: Mine');
  });
});
