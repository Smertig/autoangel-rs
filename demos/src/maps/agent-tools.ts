import type { AnimatedModel, BmdModel } from 'autoangel';
import { CHANGE_TIMEOUT_MS, checkAllowed, createUndoTool, describeLastStep, toStepTitle } from '@shared/agent/changes';
import type { AgentTool } from '@shared/agent/connect';
import { readGivenFile } from '@shared/agent/files';
import { captureWhenLoaded } from '@shared/agent/screenshot';
import { addStep } from '@shared/edits/history';
import { normalizePath } from '@shared/util/path';
import { checkSize, measure, planBuildingChanges, type AgentBuildingChange } from './edits/agentBuildings';
import { checkNumbers, createGroundAt, type AgentPlace } from './edits/agentPlaces';
import { planModelChanges, type AgentModelChange } from './edits/agentChanges';
import { addedFiles } from './edits/files';
import { searchModels } from './edits/ModelPicker';
import { buildingChanges, countModelChanges, createBuilding, heading, newId, turnTo, type MapHistory, type MapStep } from './edits/types';
import type { MapEditsApi } from './edits/useMapEdits';
import type { MapToWrite } from './edits/write';
import type { ImportedBuilding } from './import/import-building';
import { buildingPath, flipZ } from './location';
import type { CameraView } from './map-camera';
import { playedAction } from './model-actions';
import type { BuildingInfo, EditedBuilding, Vec3 } from './worker-protocol';

/** The map shown in the page, once its ground is there. */
export interface ShownMap {
  /** As they are shown. */
  buildings: readonly BuildingInfo[];
  selectedId: number | null;
  getView(): CameraView;
  setView(view: CameraView): void;
  /** Selects a building and moves the camera to it. */
  showBuilding(id: number): void;
  /** Null unless the building is loaded. */
  getBounds(id: number): { min: Vec3; max: Vec3 } | null;
  /** Null outside of the map. */
  getGroundHeight(x: number, z: number): Promise<number | null>;
  /** Animated models as they are shown, in the game's coordinates. */
  models: readonly AnimatedModel[];
  selectedModelId: number | null;
  /** Null unless the model is loaded. */
  getModelBounds(id: number): { min: Vec3; max: Vec3 } | null;
  /** Null when the map cannot be edited or its edits are still loading. */
  edits: {
    api: Pick<MapEditsApi, 'editing' | 'history' | 'change'>;
    original: Pick<MapToWrite, 'name' | 'models' | 'buildings'>;
    modelFiles: readonly string[];
    /** Names of the actions of an `.ecm` file. */
    readActions: (path: string) => Promise<string[]>;
    /** The same for buildings. */
    buildingFiles: readonly string[];
    readBuilding: (path: string) => Promise<BmdModel>;
    /** Makes a building of a model of another program and its textures. */
    importBuilding: (files: File[]) => Promise<ImportedBuilding>;
    /** Fails if the map cannot be written with these edits. */
    check: (history: MapHistory) => Promise<void>;
  } | null;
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
  /** Whether the user lets agents change maps. */
  mayEdit: () => boolean;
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

/** Input of the tools that find things on the map. */
interface PlaceQuery {
  query?: string;
  near?: { x: number; z: number; radius: number };
  offset?: number;
  limit?: number;
}

const placeQuery = (what: string) => ({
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
      description: `Only ${what} with the position inside this circle`,
    },
    offset: { type: 'integer', minimum: 0, description: `Number of ${what} to skip, to read on when hasMore is true` },
    limit: { type: 'integer', minimum: 1, description: `Maximum number of ${what}, ${DEFAULT_LIMIT} by default` },
  },
});

/** Finds by the ID, which goes first, by parts of the path or around a point, the nearest first. */
function findPlaces<T extends { id: number; path: string }>(
  all: T[], getPosition: (item: T) => Vec3, { query = '', near, offset = 0, limit = DEFAULT_LIMIT }: PlaceQuery,
): { found: Array<T & { distance?: number }>; hasMore: boolean } {
  const text = query.trim().toLowerCase().replace(/\\/g, '/');
  const words = text.split(/\s+/);
  const hasId = ({ id }: T) => String(id) === text;
  const hasWords = ({ path }: T) => words.every((word) => path.toLowerCase().includes(word));
  const distance = (item: T) => {
    const [x, , z] = getPosition(item);
    return near ? Math.hypot(x - near.x, z - near.z) : 0;
  };
  const found = [...all.filter(hasId), ...all.filter((item) => !hasId(item) && hasWords(item))]
    .filter((item) => !near || distance(item) <= near.radius)
    .sort((a, b) => distance(a) - distance(b));
  const end = offset + limit;
  return {
    found: found.slice(offset, end).map((item) =>
      (near ? { ...item, distance: Number(distance(item).toFixed(1)) } : item)),
    hasMore: found.length > end,
  };
}

const withBounds = <T>(item: T, bounds: { min: Vec3; max: Vec3 } | null) =>
  (bounds ? { ...item, bounds: gameBounds(bounds) } : item);

const describeEdited = (id: number, edited: EditedBuilding, model: BmdModel) => withBounds({
  id,
  path: normalizePath(edited.file),
  position: edited.pos.map((v) => Number(v.toFixed(2))),
  turn: heading(edited),
  size: edited.size ?? 1,
}, measure(model, edited));

const describeModel = (model: AnimatedModel) => ({
  id: model.export_id,
  path: normalizePath(model.model_path),
  position: model.pos.map((v) => Number(v.toFixed(2))),
  turn: heading(model),
});

/** What an agent can do with the maps. */
export function createMapsAgentTools(page: MapsAgentPage): AgentTool[] {
  const describe = (building: BuildingInfo) =>
    ({ id: building.id, path: buildingPath(page.getOpenMap()!, building), position: gamePoint(building.pos) });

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

  const tools: AgentTool[] = [
    {
      name: 'list_maps',
      description: 'List the maps of the Perfect World client open in this tab, and what the tab shows now: '
        + 'the map, the camera and what is selected. Coordinates are in meters as in the game: [x, y, z], y is up. '
        + 'While edits.editing is false, the page and the other tools show the original map; change_models and '
        + 'change_buildings switch to editing by themselves.',
      annotations: { readOnlyHint: true, untrustedContentHint: true },
      execute() {
        const name = page.getOpenMap();
        const shown = name === null ? null : page.getShownMap();
        const selected = shown?.buildings.find(({ id }) => id === shown.selectedId);
        const selectedModel = shown?.models.find((m) => m.export_id === shown.selectedModelId);
        const edits = shown?.edits;
        return {
          maps: page.getMaps(),
          openMap: name === null ? null : {
            name,
            opening: shown === null,
            camera: shown && gameView(shown.getView()),
            selectedBuilding: selected ? describe(selected) : null,
            selectedModel: selectedModel ? describeModel(selectedModel) : null,
            ...(edits && {
              edits: {
                editing: edits.api.editing,
                changesAllowed: page.mayEdit(),
                changedModels: countModelChanges(edits.api.history),
                changedBuildings: buildingChanges(edits.api.history).size,
                lastStep: describeLastStep(edits.api.history),
              },
            }),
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
      inputSchema: placeQuery('buildings'),
      annotations: { readOnlyHint: true, untrustedContentHint: true },
      async execute(input) {
        const { buildings, getBounds } = await waitForMap();
        const positions = new Map(buildings.map(({ id, pos }) => [id, flipZ(pos)]));
        const { found, hasMore } = findPlaces(buildings.map(describe), ({ id }) => positions.get(id)!, input);
        return { buildings: found.map((b) => withBounds(b, getBounds(b.id))), hasMore };
      },
    },
    {
      name: 'find_models',
      description: 'Find animated models on the open map, such as animals, windmills and fish, by ID, by '
        + 'case-insensitive parts of the path of the .ecm file, or around a point, the nearest first. Returns their '
        + 'IDs, positions in the game\'s coordinates and turns, and the bounds of those loaded around the camera.',
      inputSchema: placeQuery('models'),
      annotations: { readOnlyHint: true, untrustedContentHint: true },
      async execute(input) {
        const { models, getModelBounds } = await waitForMap();
        const positions = new Map(models.map((m) => [m.export_id, m.pos]));
        const { found, hasMore } = findPlaces(models.map(describeModel), ({ id }) => positions.get(id)!, input);
        return { models: found.map((m) => withBounds(m, getModelBounds(m.id))), hasMore };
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
      description: 'Take a picture of the open map from the current camera, without the panels of the page, '
        + 'but with an orange outline around what is selected and, while the user edits, its handles. Waits until the surroundings have loaded, for up to 30 seconds.',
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
  return [...tools, ...createEditTools(page.mayEdit, followMap, waitForMap)];
}

function createEditTools(
  mayEdit: () => boolean, followMap: () => () => ShownMap | null, waitForMap: (getMap: () => ShownMap | null) => Promise<ShownMap>,
): AgentTool[] {
  async function waitForEdits(getMap = followMap()) {
    const { edits, getGroundHeight } = await waitForMap(getMap);
    if (!edits) throw new Error('The edits of the map are still loading. Try again.');
    return { ...edits, getGroundHeight, getMap };
  }

  type Edits = Awaited<ReturnType<typeof waitForEdits>>;

  const findFiles = (
    name: string, description: string, example: string, archive: string, getFiles: (edits: Edits) => readonly string[],
  ): AgentTool => ({
    name,
    description,
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: `Parts of the path in any order, separated by spaces, e.g. "${example}"` },
        offset: { type: 'integer', minimum: 0, description: 'Number of files to skip, to read on when hasMore is true' },
        limit: { type: 'integer', minimum: 1, description: `Maximum number of files, ${DEFAULT_LIMIT} by default` },
      },
      required: ['query'],
    },
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    async execute(input) {
      const { query, offset = 0, limit = DEFAULT_LIMIT } = input as { query: string; offset?: number; limit?: number };
      const files = getFiles(await waitForEdits());
      if (files.length === 0) throw new Error(`${archive} of the client is missing.`);
      const found = searchModels(files, query);
      return { files: found.slice(offset, offset + limit), hasMore: found.length > offset + limit };
    },
  });

  /** Adds a step with what `plan` returns to the edits of the open map, if the user allows it. */
  async function addAgentStep(
    title: string, plan: (history: MapHistory, edits: Edits, signal: AbortSignal) => Promise<Pick<MapStep, 'changes' | 'buildings' | 'files'>>,
  ): Promise<Edits> {
    checkAllowed(mayEdit());
    const signal = AbortSignal.timeout(CHANGE_TIMEOUT_MS);
    const edits = await waitForEdits();
    await edits.api.change(async (history) => {
      const planned = await plan(history, edits, signal);
      const next = addStep(history, { at: Date.now(), title: toStepTitle(title), ...planned, byAgent: true });
      if (planned.buildings) await edits.check(next);
      // All of this took time, in which the user may have taken the permission back or left the map.
      checkAllowed(mayEdit());
      if (edits.getMap()?.edits?.original.models !== edits.original.models) {
        throw new Error('The map was closed before the change was made.');
      }
      signal.throwIfAborted();
      return next;
    }, true);
    return edits;
  }

  return [
    findFiles(
      'find_model_files',
      'Find .ecm files of animated models in the client, which change_models can add to a map, by '
        + 'case-insensitive parts of the path. Most names are in Chinese.',
      '骑宠 狮子', 'models.pck', ({ modelFiles }) => modelFiles,
    ),
    findFiles(
      'find_building_files',
      'Find .bmd files of buildings of all maps of the client, which change_buildings can add to the open map, by '
        + 'case-insensitive parts of the path. The folder is the name of the map that a building is from. Most names '
        + 'are only numbers.',
      'a33 litmodel_54', 'litmodels.pck', ({ buildingFiles }) => buildingFiles,
    ),
    {
      name: 'change_models',
      description: 'Add, change or delete animated models of the open map, all as one step of the edit history, or '
        + 'none of them if any change is not possible. Buildings are changed by change_buildings. The files on the disk '
        + 'stay as they are: the user downloads a patch. Undone steps, which the user could redo, are dropped. '
        + 'Returns the added and changed models, with IDs of the added ones, the animations they have and the one '
        + 'they play, null if they stand still.',
      inputSchema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'What is done, for the history, e.g. "Put a lion by the gate"' },
          changes: {
            type: 'array',
            minItems: 1,
            items: {
              type: 'object',
              properties: {
                action: { type: 'string', enum: ['add', 'change', 'delete'] },
                id: { type: 'integer', description: 'For "change" and "delete": model ID from find_models' },
                path: { type: 'string', description: 'For "add": path from find_model_files' },
                x: { type: 'number', description: 'Needed for "add"; stays as it is in "change" if absent' },
                y: {
                  type: 'number',
                  description: 'Height of the origin of the model, usually its feet. If absent, an added model '
                    + 'stands on the ground, and a changed one stays as high above the ground as it was. Needed to '
                    + 'put a model on a building.',
                },
                z: { type: 'number', description: 'The same as x' },
                turn: {
                  type: 'number',
                  description: 'Where the model looks, in degrees: 0 is +z, 90 is +x. For "add" it is 0 by default.',
                },
                animation: {
                  type: 'string',
                  description: 'What the model plays all the time: one of its animations, which the result lists. '
                    + 'If absent, an added model rests or stands, and a changed one plays the same as before.',
                },
              },
              required: ['action'],
            },
          },
        },
        required: ['title', 'changes'],
      },
      annotations: { untrustedContentHint: true },
      async execute(input) {
        const { title, changes } = input as unknown as { title: string; changes: AgentModelChange[] };
        let planned: MapStep['changes'] = [];
        const { readActions } = await addAgentStep(title, async (history, { original, ...options }) => {
          planned = await planModelChanges(changes, history, { original: original.models, ...options });
          return { changes: planned };
        });
        const models = planned.flatMap(({ model }) => model ?? []);
        return {
          models: await Promise.all(models.map(async (model) => {
            const animations = await readActions(model.model_path);
            return { ...describeModel(model), animation: playedAction(animations, model.action), animations };
          })),
        };
      },
    },
    {
      name: 'change_buildings',
      description: 'Add, change or delete buildings of the open map, all as one step of the edit history, or none of '
        + 'them if any change is not possible. An added building is a copy of a model of this or another map. Light '
        + 'and shadows are painted on buildings and do not change when they move or turn. The files on the disk stay '
        + 'as they are: the user downloads a patch. Undone steps, which the user could redo, are dropped. Returns the '
        + 'added and changed buildings with their bounds, turns and sizes, and IDs of the added ones.',
      inputSchema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'What is done, for the history, e.g. "Move the tower to the gate"' },
          changes: {
            type: 'array',
            minItems: 1,
            items: {
              type: 'object',
              properties: {
                action: { type: 'string', enum: ['add', 'change', 'delete'] },
                id: { type: 'integer', description: 'For "change" and "delete": building ID from find_buildings' },
                path: { type: 'string', description: 'For "add": path from find_building_files or find_buildings' },
                x: {
                  type: 'number',
                  description: 'Of the origin of the model, which may be away from its middle: see the returned '
                    + 'bounds. Needed for "add"; stays as it is in "change" if absent.',
                },
                y: {
                  type: 'number',
                  description: 'Height of the origin. If absent, a building of this map stays as high above the '
                    + 'ground as it was, and its copy the same; the lowest point of one from another map is put on the '
                    + 'ground.',
                },
                z: { type: 'number', description: 'The same as x' },
                turn: {
                  type: 'number',
                  description: 'Direction of the model, in degrees: 0 is +z, 90 is +x. Stays as it is if absent; '
                    + 'then the result tells what it is, and "add" copies it.',
                },
                size: {
                  type: 'number',
                  exclusiveMinimum: 0,
                  description: 'How many times larger than in its file, along all axes, with its collision: 1 is the '
                    + 'size in the file. Without a position or a turn, the middle of its bottom stays in place, so '
                    + 'the position of the origin may change. Stays as it is if absent, and "add" copies it.',
                },
              },
              required: ['action'],
            },
          },
        },
        required: ['title', 'changes'],
      },
      annotations: { untrustedContentHint: true },
      async execute(input) {
        const { title, changes } = input as unknown as { title: string; changes: AgentBuildingChange[] };
        let result: object[] = [];
        await addAgentStep(title, async (history, { original, buildingFiles: files, readBuilding: readModel, getGroundHeight }) => {
          const buildings = await planBuildingChanges(changes, history, {
            map: original.name, original: original.buildings, files: [...files, ...addedFiles(history).keys()], readModel, getGroundHeight,
          });
          const describe = async (id: number, edited: EditedBuilding) =>
            describeEdited(id, edited, await readModel(edited.file));
          result = await Promise.all(buildings.flatMap(({ id, building }) => (building ? [describe(id, building)] : [])));
          return { changes: [], buildings };
        });
        return { buildings: result };
      },
    },
    {
      name: 'import_building',
      description: 'Import a model of another program, such as Blender, from an .fbx or .obj file as a new building of '
        + 'the open map, as one step of the edit history. You can also write an .obj yourself. 1 unit of an .obj is a '
        + 'meter, and y is up. The origin is put at the middle of the bottom. Light and shadows are painted on the '
        + 'building. Characters walk through it, as it has no collision yet. Then change_buildings can move, turn, '
        + 'resize, copy and delete it. Returns the building with its bounds, and missingFiles that the model refers to.',
      inputSchema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'What is done, for the history, e.g. "Put a castle on the hill"' },
          files: {
            type: 'array',
            minItems: 1,
            description: 'One .fbx or .obj, the .mtl of the .obj, and textures (.png, .jpg, .tga, .dds), unless they '
              + 'are inside of the .fbx',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string', description: 'Name as the model refers to it, e.g. "castle.obj"' },
                text: { type: 'string', description: 'Contents of a text file, such as .obj or .mtl' },
                url: {
                  type: 'string',
                  description: 'Instead of text: where the page fetches the file, e.g. '
                    + '"http://127.0.0.1:8123/castle.fbx". The server must send "Access-Control-Allow-Origin: *".',
                },
              },
              required: ['name'],
            },
          },
          x: { type: 'number' },
          z: { type: 'number' },
          y: { type: 'number', description: 'Height of the bottom; on the ground if absent' },
          turn: { type: 'number', description: 'In degrees: 0 by default, and 90 turns its +z side to +x' },
          size: { type: 'number', exclusiveMinimum: 0, description: 'How many times larger to make it than in the file' },
        },
        required: ['title', 'files', 'x', 'z'],
      },
      annotations: { untrustedContentHint: true },
      async execute(input) {
        const { title, files, ...place } = input as unknown as {
          title: string; files: Array<{ name: string; text?: string; url?: string }>;
        } & AgentPlace & { x: number; z: number; size?: number };
        checkNumbers(place);
        checkSize(place.size);
        let result: object = {};
        await addAgentStep(title, async (history, { importBuilding, getGroundHeight }, signal) => {
          const given = await Promise.all(files.map(async (file) =>
            new File([await readGivenFile(file.name, file, signal)], file.name)));
          const { x, z, y = await createGroundAt(getGroundHeight)(x, z), turn = 0, size } = place;
          const { path, model, missing, files: added } = await importBuilding(given);
          const building = turnTo({ ...createBuilding(path, [x, y, z]), size }, turn);
          const id = newId(history);
          result = { building: describeEdited(id, building, model), missingFiles: missing };
          return { changes: [], buildings: [{ id, building }], files: added };
        });
        return result;
      },
    },
    createUndoTool<MapStep>(mayEdit, async (make) => (await waitForEdits()).api.change(make, true)),
  ];
}
