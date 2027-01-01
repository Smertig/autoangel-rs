import type { AgentTool } from '@shared/agent/connect';
import { captureWhenLoaded } from '@shared/agent/screenshot';
import { buildingPath, flipZ } from './location';
import type { CameraView } from './map-camera';
import type { BuildingInfo, Vec3 } from './worker-protocol';

/** The map shown in the page, once its ground is there. */
export interface ShownMap {
  buildings: BuildingInfo[];
  selectedId: number | null;
  getView(): CameraView;
  setView(view: CameraView): void;
  /** Selects a building and moves the camera to it. */
  showBuilding(id: number): void;
  /** Null unless the building is loaded. */
  getBounds(id: number): { min: Vec3; max: Vec3 } | null;
  /** Null outside of the map. */
  getGroundHeight(x: number, z: number): Promise<number | null>;
  /** Whether the surroundings of the camera are loading, or it still moves. */
  isBusy(): boolean;
  /** Where the map is drawn. */
  container: HTMLElement;
}

export interface MapsAgentPage {
  getMaps(): string[];
  /** Name of the map the page shows or opens now. */
  getOpenMap(): string | null;
  openMap(name: string): void;
  /** Null while the map is opening; throws when it cannot be opened. */
  getShownMap(): ShownMap | null;
}

const DEFAULT_LIMIT = 50;
const DEFAULT_SETTLE_MS = 500;
/** With the half a minute that a screenshot waits after it, less than the minute the relay gives to a call. */
const MAX_OPENING_MS = 25_000;

const point = (description: string) => ({
  type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3, description,
});

/** A point in the game's coordinates, as the page shows it. */
const gamePoint = (p: Vec3) => flipZ(p).map((v) => Number(v.toFixed(1)));
const gameView = ({ eye, target }: CameraView) => ({ eye: gamePoint(eye), target: gamePoint(target) });

/** The axis that changes its sign also swaps its ends. */
function gameBounds({ min, max }: { min: Vec3; max: Vec3 }) {
  return { min: gamePoint([min[0], min[1], max[2]]), max: gamePoint([max[0], max[1], min[2]]) };
}

/** What an agent can do with the maps. */
export function createMapsAgentTools(page: MapsAgentPage): AgentTool[] {
  const describe = ({ id, path, pos }: BuildingInfo) =>
    ({ id, path: buildingPath(page.getOpenMap()!, path), position: gamePoint(pos) });

  /** Gives the shown map while it stays the one that was open when a tool was called. */
  function followMap(): () => ShownMap | null {
    const name = page.getOpenMap();
    if (name === null) throw new Error('No map is open.');
    return () => {
      if (page.getOpenMap() !== name) throw new Error(`The map "${name}" is no longer open.`);
      return page.getShownMap();
    };
  }

  async function waitForMap(getMap = followMap()): Promise<ShownMap> {
    const start = performance.now();
    for (;;) {
      const shown = getMap();
      if (shown) return shown;
      if (document.hidden) {
        throw new Error('The tab is hidden, so the map may not open. Ask the user to bring it to the front.');
      }
      if (performance.now() - start > MAX_OPENING_MS) throw new Error('The map is still opening. Try again.');
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }

  return [
    {
      name: 'list_maps',
      description: 'List the maps of the Perfect World client open in this tab, and what the tab shows now: '
        + 'the map, the camera and the selected building. Coordinates are in meters as in the game: [x, y, z], y is up.',
      annotations: { readOnlyHint: true, untrustedContentHint: true },
      execute() {
        const name = page.getOpenMap();
        const shown = name === null ? null : page.getShownMap();
        const selected = shown?.buildings.find(({ id }) => id === shown.selectedId);
        return {
          maps: page.getMaps(),
          openMap: name === null ? null : {
            name,
            opening: shown === null,
            camera: shown && gameView(shown.getView()),
            selectedBuilding: selected ? describe(selected) : null,
          },
        };
      },
    },
    {
      name: 'open_map',
      description: 'Open a map in the tab. The other tools wait until it has opened.',
      inputSchema: {
        type: 'object',
        properties: { name: { type: 'string', description: 'Name from list_maps' } },
        required: ['name'],
      },
      annotations: { untrustedContentHint: true },
      execute(input) {
        const name = (input as { name: string }).name.toLowerCase();
        if (!page.getMaps().includes(name)) throw new Error(`There is no map "${name}".`);
        page.openMap(name);
        return { opened: name };
      },
    },
    {
      name: 'find_buildings',
      description: 'Find buildings on the open map by ID, by case-insensitive parts of the model path, or around a '
        + 'point, the nearest first. Returns their IDs, model paths in the archives and positions in the game\'s '
        + 'coordinates, and the bounds of those loaded around the camera. Most names are only numbers, so they do '
        + 'not tell what a building is.',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'ID, or parts of the path in any order, separated by spaces' },
          near: {
            type: 'object',
            properties: {
              x: { type: 'number' },
              z: { type: 'number' },
              radius: { type: 'number', minimum: 0, description: 'In meters' },
            },
            required: ['x', 'z', 'radius'],
            description: 'Only buildings with the position inside this circle',
          },
          offset: { type: 'integer', minimum: 0, description: 'Number of buildings to skip, to read on when hasMore is true' },
          limit: { type: 'integer', minimum: 1, description: `Maximum number of buildings, ${DEFAULT_LIMIT} by default` },
        },
      },
      annotations: { readOnlyHint: true, untrustedContentHint: true },
      async execute(input) {
        const { query = '', near, offset = 0, limit = DEFAULT_LIMIT } = input as {
          query?: string; near?: { x: number; z: number; radius: number }; offset?: number; limit?: number;
        };
        const text = query.trim().toLowerCase().replace(/\\/g, '/');
        const words = text.split(/\s+/);
        const { buildings, getBounds } = await waitForMap();
        const hasId = ({ id }: BuildingInfo) => String(id) === text;
        const hasWords = (b: BuildingInfo) => {
          const path = describe(b).path.toLowerCase();
          return words.every((word) => path.includes(word));
        };
        const distance = ({ pos }: BuildingInfo) => {
          const [x, , z] = flipZ(pos);
          return near ? Math.hypot(x - near.x, z - near.z) : 0;
        };
        const found = [...buildings.filter(hasId), ...buildings.filter((b) => !hasId(b) && hasWords(b))]
          .filter((b) => !near || distance(b) <= near.radius)
          .sort((a, b) => distance(a) - distance(b));
        const end = offset + limit;
        return {
          buildings: found.slice(offset, end).map((b) => {
            const bounds = getBounds(b.id);
            return {
              ...describe(b),
              ...(bounds && { bounds: gameBounds(bounds) }),
              ...(near && { distance: Number(distance(b).toFixed(1)) }),
            };
          }),
          hasMore: found.length > end,
        };
      },
    },
    {
      name: 'get_ground_height',
      description: 'Get the height (y) of the ground of the open map at a point, without buildings and water.',
      inputSchema: {
        type: 'object',
        properties: { x: { type: 'number' }, z: { type: 'number' } },
        required: ['x', 'z'],
      },
      annotations: { readOnlyHint: true },
      async execute(input) {
        const { x, z } = input as { x: number; z: number };
        const [sceneX, , sceneZ] = flipZ([x, 0, z]);
        const height = await (await waitForMap()).getGroundHeight(sceneX, sceneZ);
        if (height === null) throw new Error('The point is outside of the map.');
        return { height: Number(height.toFixed(2)) };
      },
    },
    {
      name: 'show_building',
      description: 'Select a building of the open map and move the camera to it, as a click on it in the search does.',
      inputSchema: {
        type: 'object',
        properties: { id: { type: 'integer', description: 'Building ID from find_buildings' } },
        required: ['id'],
      },
      annotations: { untrustedContentHint: true },
      async execute(input) {
        const { id } = input as { id: number };
        const shown = await waitForMap();
        const building = shown.buildings.find((b) => b.id === id);
        if (!building) throw new Error(`There is no building ${id} on this map.`);
        shown.showBuilding(id);
        return { shown: describe(building) };
      },
    },
    {
      name: 'set_camera',
      description: 'Put the camera of the open map at a point and turn it to another one, in the game\'s coordinates. '
        + 'The camera stays above the ground. Returns where it is now; the target is what the middle of the view shows.',
      inputSchema: {
        type: 'object',
        properties: {
          eye: point('Where the camera is: [x, y, z], y is up'),
          target: point('Where it looks: [x, y, z]'),
        },
        required: ['eye', 'target'],
      },
      annotations: { untrustedContentHint: true },
      async execute(input) {
        const { eye, target } = input as { eye: Vec3; target: Vec3 };
        const shown = await waitForMap();
        shown.setView({ eye: flipZ(eye), target: flipZ(target) });
        return { camera: gameView(shown.getView()) };
      },
    },
    {
      name: 'screenshot',
      description: 'Take a picture of the open map from the current camera, without the panels of the page. '
        + 'Waits until the surroundings have loaded, for up to 30 seconds.',
      inputSchema: {
        type: 'object',
        properties: {
          settleMs: {
            type: 'integer',
            minimum: 0,
            description: 'The surroundings count as loaded when nothing has been loading for this many '
              + `milliseconds, ${DEFAULT_SETTLE_MS} by default. Raise it if the picture is incomplete.`,
          },
        },
      },
      annotations: { readOnlyHint: true, untrustedContentHint: true },
      async execute(input) {
        const { settleMs = DEFAULT_SETTLE_MS } = input as { settleMs?: number };
        const getMap = followMap();
        await waitForMap(getMap);
        let busyAt = performance.now();
        const getIdleTime = () => {
          const now = performance.now();
          if (getMap()?.isBusy() ?? true) busyAt = now;
          return now - busyAt;
        };
        return captureWhenLoaded(() => getMap()?.container ?? null, getIdleTime, settleMs);
      },
    },
  ];
}
