import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMapsAgentTools, type ShownMap } from '../agent-tools';
import type { CameraView } from '../map-camera';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setup() {
  let view: CameraView = { eye: [0, 50, 100], target: [0, 0, 0] };
  const shown: ShownMap = {
    buildings: [
      { id: 12, path: '城门\\Gate.bmd', pos: [0, 5, -100] },
      { id: 2, path: '塔\\Tower.bmd', pos: [30, 5, -100] },
      { id: 7, path: '塔\\gate tower.bmd', pos: [4, 5, -103] },
    ],
    selectedId: 2,
    getView: () => view,
    setView: (next) => { view = next; },
    showBuilding: vi.fn(),
    getBounds: (id) => (id === 7 ? { min: [1, 4, -105], max: [6, 9, -100] } : null),
    getGroundHeight: async (x, z) => (x === 3 && z === -4 ? 12.345 : null),
    isBusy: () => false,
    container: {} as HTMLElement,
  };
  const page = {
    getMaps: () => ['hill', 'world'],
    getOpenMap: vi.fn<() => string | null>(() => 'hill'),
    openMap: vi.fn(),
    getShownMap: vi.fn<() => ShownMap | null>(() => shown),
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
    const { call, find } = setup();
    expect(await find({ near: { x: 4, z: 103, radius: 10 } })).toEqual([[7, 12], false]);
    expect(await find({ near: { x: 4, z: 103, radius: 10 }, query: '城门' })).toEqual([[12], false]);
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
