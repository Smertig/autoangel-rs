/// <reference lib="webworker" />

// Parses maps and building models away from the main thread. What it returns is
// in scene space, unless the protocol says otherwise: the game's left-handed Z is negated.

import type { MapScene, WaterArea } from 'autoangel';
import type { AutoangelModule } from '../types/autoangel';
import { normalizePath } from '@shared/util/path';
import { fetchMapFile, type MapFiles } from './client-files';
import { readBody, responseSize } from '@shared/share/relay';
import { groupEffects } from './effect-kinds';
import { type GroundSquare, overlap, scatterGrass } from './grass-scatter';
import { packMasks } from './ground-masks';
import { readHulls } from './hulls';
import { mergeBuildings } from './merge-buildings';
import { placeRelief } from './relief';
import { stackImages } from './stack-images';
import { buildTree, groupTrees } from './tree-models';
import { mergeWater, type WaterRect } from './water-rects';
import type { BuildingInfo, EffectKind, GrassPatch, GroundData, LoadProgress, MapOverview, TerrainBlockData, TreeKind, WorkerRequest } from './worker-protocol';

/** Progress is reported at least this often. */
const PROGRESS_BYTES = 100_000;

type Terrain = ReturnType<AutoangelModule['parseTerrain']>;
type Blocks = ReturnType<AutoangelModule['TerrainBlocks']['open']>;
type Masks = ReturnType<AutoangelModule['GroundMasks']['open']>;
type LightMaps = ReturnType<AutoangelModule['GroundLightMaps']['open']>;
type GrassFile = ReturnType<AutoangelModule['GrassAreas']['open']>;

let wasmReady: Promise<AutoangelModule>;
/** Assigned as soon as a map is requested, so that the latest request wins. */
let opened: Promise<MapReader> | null = null;

async function initWasm(cdn: string): Promise<AutoangelModule> {
  const mod = await import(/* @vite-ignore */ `${cdn}/autoangel.js`);
  await mod.default(`${cdn}/autoangel_bg.wasm`);
  return mod as AutoangelModule;
}

type OnProgress = (progress: LoadProgress) => void;
/** Called for every received part of a file; null when its size is unknown. */
type OnFraction = (fraction: number | null) => void;

/** Files of one map; counts how much of them has been read. */
class CountedFiles {
  loaded = 0;

  constructor(private readonly files: MapFiles) {}

  has(name: string): boolean {
    return this.files.has(name.toLowerCase());
  }

  async read(name: string, onFraction?: OnFraction): Promise<Uint8Array> {
    const file = this.files.get(name.toLowerCase());
    if (!file) throw new Error(`${name} is missing`);
    const response = await fetchMapFile(file).catch((e: Error) => { throw new Error(`${name}: ${e.message}`); });
    const size = typeof file === 'string' ? responseSize(response) : file.size;
    let before = 0;
    return readBody(response, (received) => {
      this.loaded += received - before;
      before = received;
      onFraction?.(size ? received / size : null);
    });
  }
}

class MapReader {
  /** Opened files of sub-terrains by name. */
  private readonly blocks = new Map<string, Promise<Blocks>>();
  private readonly masks = new Map<string, Promise<Masks>>();
  private readonly lightMaps = new Map<string, Promise<LightMaps>>();
  private readonly grassFiles = new Map<string, Promise<GrassFile>>();
  private freed = false;
  /** Cells of the terrain along the side of a cell of the overview. */
  private readonly stride: number;

  private constructor(
    private readonly wasm: AutoangelModule,
    private readonly files: CountedFiles,
    private readonly terrain: Terrain,
    private readonly buildings: BuildingInfo[],
    private readonly trees: TreeKind[],
    private readonly effects: EffectKind[],
    private readonly areas: Pick<MapScene, 'animated_models' | 'waters' | 'grass_kinds' | 'grasses' | 'zones'>,
    /** The most cells that the overview may have along a side. */
    maxCells: number,
  ) {
    const { block_grid: grid, block_rows, block_cols } = terrain;
    let stride = 1;
    while (stride < grid && (Math.max(block_rows, block_cols) * grid) / stride > maxCells) stride *= 2;
    this.stride = stride;
  }

  static async open(
    wasm: AutoangelModule,
    { name, files: mapFiles, maxCells }: Extract<WorkerRequest, { type: 'open' | 'preview' }>,
    onProgress: OnProgress,
  ): Promise<MapReader> {
    const files = new CountedFiles(mapFiles);
    const report = () => onProgress({ step: 'Building list', fraction: null, bytes: files.loaded });
    report();
    const [trn2, ecwld, ecbsd] = await Promise.all(
      ['trn2', 'ecwld', 'ecbsd'].map((ext) => files.read(`${name}.${ext}`, report)),
    );
    const scene = wasm.parseMapScene(ecwld, ecbsd);
    const buildings = scene.buildings.map((b) => ({
      id: b.export_id,
      path: b.model_path,
      pos: [b.pos[0], b.pos[1], -b.pos[2]] as [number, number, number],
      reflect: b.reflect,
      refract: b.refract,
    }));
    return new MapReader(
      wasm, files, wasm.parseTerrain(trn2), buildings, groupTrees(scene), groupEffects(scene),
      scene, maxCells,
    );
  }

  /** Size of the map's files read so far. */
  get bytesRead(): number {
    return this.files.loaded;
  }

  /** The map without its relief and water, which take longer to load. */
  overview(): MapOverview {
    const { block_grid: grid, block_rows: blockRows, block_cols: blockCols } = this.terrain;
    const perBlock = grid / this.stride;
    const cols = blockCols * perBlock + 1;
    const rows = blockRows * perBlock + 1;
    return {
      width: this.terrain.width,
      length: this.terrain.length,
      blockSize: this.terrain.block_size,
      blockRows,
      blockCols,
      groundBlocks: this.terrain.mask_blocks,
      reliefBlocks: this.terrain.sub_terrain_blocks,
      rows,
      cols,
      heights: new Float32Array(rows * cols).fill(NaN),
      buildings: this.buildings,
      trees: this.trees,
      effects: this.effects,
      models: this.areas.animated_models,
      grass: this.areas.grass_kinds.map((kind) => ({
        model: normalizePath(kind.model_path), range: kind.sight_range, softness: kind.softness,
      })),
      zones: this.areas.zones,
      water: [],
    };
  }

  /** The map with everything loaded. */
  async fullOverview(onProgress: OnProgress): Promise<MapOverview> {
    const map = this.overview();
    const count = this.terrain.sub_terrain_names.length;
    const perRow = map.blockCols / map.reliefBlocks;
    const fractions = new Array<number>(count).fill(0);
    const load = (i: number) => this.subTerrain(i, (fraction) => {
      fractions[i] = fraction ?? 0;
      const loaded = fractions.filter((f) => f === 1).length;
      onProgress({
        step: count > 1 ? `Terrain ${loaded}/${count}` : 'Terrain',
        fraction: fractions.reduce((sum, f) => sum + f, 0) / count,
        bytes: this.bytesRead,
      });
    });
    for (let i = 0; i < count; i++) {
      // Files from a host arrive slowly one by one, so the next ones are requested early.
      for (let next = i; next < Math.min(i + 4, count); next++) load(next).catch(() => {});
      const [row, col] = [Math.floor(i / perRow), i % perRow];
      placeRelief(map, row, col, await this.relief(row, col));
    }
    map.water = await this.water(onProgress);
    return map;
  }

  /** Heights of a sub-terrain on the grid of the overview. */
  async relief(row: number, col: number, onProgress?: OnProgress): Promise<Float32Array<ArrayBuffer>> {
    const { block_grid: grid, block_cols: blockCols, sub_terrain_blocks: side } = this.terrain;
    const { stride } = this;
    const perBlock = grid / stride;
    const cols = side * perBlock + 1;
    const heights = new Float32Array(cols * cols);
    const blocks = await this.subTerrain(row * (blockCols / side) + col, () => {
      onProgress?.({ step: 'Terrain', fraction: null, bytes: this.bytesRead });
    });
    for (let i = 0; i < blocks.count; i++) {
      const block = blocks.read(i, grid);
      const source = block.heights;
      for (let r = 0; r <= perBlock; r++) {
        const target = ((block.row - row * side) * perBlock + r) * cols + (block.col - col * side) * perBlock;
        for (let c = 0; c <= perBlock; c++) {
          heights[target + c] = source[(r * (grid + 1) + c) * stride];
        }
      }
      block.free();
    }
    return heights;
  }

  /** Water that cannot be read is left out, as in the game. */
  async water(onProgress: OnProgress): Promise<WaterRect[]> {
    const PARALLEL = 4;
    const indices = new Map<string, number[]>();
    for (const { file, index } of this.areas.waters) {
      const name = normalizePath(file);
      const own = indices.get(name);
      if (own) own.push(index);
      else if (this.files.has(name)) indices.set(name, [index]);
      else console.warn(`[maps] ${name} with water is missing`);
    }

    const areas: WaterArea[] = [];
    const names = [...indices.keys()];
    for (let i = 0; i < names.length; i += PARALLEL) {
      onProgress({ step: 'Water', fraction: i / names.length, bytes: this.bytesRead });
      const batch = names.slice(i, i + PARALLEL);
      const contents = await Promise.all(batch.map((name) => this.files.read(name)));
      contents.forEach((data, k) => {
        const attempt = <T>(read: () => T): T | null => {
          try {
            return read();
          } catch (e) {
            console.warn(`[maps] Water in ${batch[k]} failed:`, e);
            return null;
          }
        };
        const file = attempt(() => this.wasm.WaterAreas.open(data));
        if (!file) return;
        for (const index of indices.get(batch[k])!) {
          const area = attempt(() => file.read(index));
          if (area) areas.push(area);
        }
        file.free();
      });
    }
    return mergeWater(areas, this.terrain.width, this.terrain.length);
  }

  async terrainBlock(row: number, col: number): Promise<TerrainBlockData> {
    const block = await this.readBlock(row, col);
    const heights = block.heights as Float32Array<ArrayBuffer>;
    const normals = block.normals as Float32Array<ArrayBuffer>;
    const { visible } = block;
    block.free();
    for (let i = 2; i < normals.length; i += 3) normals[i] = -normals[i];
    return { heights, normals, visible, grid: this.terrain.block_grid };
  }

  private async readBlock(row: number, col: number): Promise<ReturnType<Blocks['read']>> {
    const { block_grid: grid, block_cols: blockCols, sub_terrain_blocks: side } = this.terrain;
    const index = Math.floor(row / side) * (blockCols / side) + Math.floor(col / side);
    const blocks = await this.subTerrain(index);
    return blocks.read((row % side) * side + (col % side), grid);
  }

  /** Tufts on a block of the terrain. Areas that cannot be read are left out, as in the game. */
  async grass(row: number, col: number): Promise<GrassPatch[]> {
    const { block_grid: grid, block_size: size, width, length } = this.terrain;
    const place = { left: col * size - width / 2, top: length / 2 - row * size, size };
    const areas = this.areas.grasses.filter((area) => overlap(area, place));
    if (areas.length === 0) return [];
    const block = await this.readBlock(row, col);
    const ground: GroundSquare = { ...place, grid, heights: block.heights };
    block.free();

    const kinds = new Map<number, number[]>();
    for (const area of areas) {
      try {
        const bits = await this.grassCells(area);
        let tufts = kinds.get(area.kind);
        if (!tufts) kinds.set(area.kind, tufts = []);
        scatterGrass(area, bits, this.areas.grass_kinds[area.kind], ground, tufts);
      } catch (e) {
        console.warn('[maps] Grass failed:', e);
      }
    }
    return [...kinds]
      .filter(([, tufts]) => tufts.length > 0)
      .map(([kind, tufts]) => ({ kind, tufts: new Float32Array(tufts) }));
  }

  private async grassCells({ cells, rows, cols }: MapScene['grasses'][number]): Promise<Uint8Array | number[]> {
    if ('Inline' in cells) return cells.Inline.bits;
    const { file, index } = cells.Stored;
    const areas = await this.file(this.grassFiles, normalizePath(file), (data) => this.wasm.GrassAreas.open(data));
    return areas.read(index, rows, cols);
  }

  /** Requests still in progress fail instead of opening more files that nobody would free. */
  free(): void {
    this.freed = true;
    for (const files of [this.blocks, this.masks, this.lightMaps, this.grassFiles]) {
      for (const file of files.values()) file.then((f) => f.free(), () => {});
      files.clear();
    }
  }

  /** The sub-terrain that a mask area is on, and the index of the area there. */
  private maskArea(row: number, col: number): { name: string; index: number } {
    const { block_cols, sub_terrain_blocks, mask_blocks, sub_terrain_names } = this.terrain;
    const side = sub_terrain_blocks / mask_blocks;
    const subTerrain = Math.floor(row / side) * (block_cols / sub_terrain_blocks) + Math.floor(col / side);
    return { name: sub_terrain_names[subTerrain], index: (row % side) * side + (col % side) };
  }

  /** Light on a mask area by day with that at night below; null unless there are both. */
  async lights(row: number, col: number): Promise<GroundData['light']> {
    const [day, night] = await Promise.all([this.light(row, col, 't2lm'), this.light(row, col, 't2lm1')]);
    return day && night && stackImages(day.image, night.image);
  }

  private async light(
    row: number, col: number, extension: 't2lm' | 't2lm1',
  ): Promise<{ image: Uint8Array<ArrayBuffer>; border: number } | null> {
    const { name, index } = this.maskArea(row, col);
    const file = `${name}.${extension}`;
    if (!this.files.has(file)) return null;
    const maps = await this.file(this.lightMaps, file, (data) => this.wasm.GroundLightMaps.open(data));
    const image = maps.read(index) as GroundData['light'] | undefined;
    return image ? { image, border: maps.border } : null;
  }

  /** Textures of a mask area, by its place in the whole terrain. */
  async ground(row: number, col: number): Promise<GroundData> {
    const { textures } = this.terrain;
    const { name, index } = this.maskArea(row, col);
    const [masks, light] = await Promise.all([
      this.file(this.masks, `${name}.t2mk`, (data) => this.wasm.GroundMasks.open(data)),
      this.light(row, col, 't2lm'),
    ]);
    const area = masks.read(index);
    const layers = area.layers.map((l) => ({
      texture: normalizePath(textures[l.texture]),
      projection: l.projection,
      scale: [l.u_scale, l.v_scale] as [number, number],
    }));
    const packed = packMasks(layers.slice(1).map((_, i) => area.mask(i + 1)));
    area.free();
    return { layers, ...packed, light: light?.image ?? null, lightBorder: light?.border ?? 0 };
  }

  private subTerrain(index: number, onFraction?: OnFraction): Promise<Blocks> {
    return this.file(this.blocks, `${this.terrain.sub_terrain_names[index]}.t2bk`, (data) => {
      onFraction?.(1);
      return this.wasm.TerrainBlocks.open(data);
    }, onFraction);
  }

  private file<T>(
    opened: Map<string, Promise<T>>,
    name: string,
    open: (data: Uint8Array) => T,
    onFraction?: OnFraction,
  ): Promise<T> {
    if (this.freed) return Promise.reject(new Error('The map is closed'));
    let file = opened.get(name);
    if (!file) {
      file = this.files.read(name, onFraction).then(open);
      // Let a later request try again.
      file.catch(() => opened.delete(name));
      opened.set(name, file);
    }
    return file;
  }
}

async function handle(request: WorkerRequest, onProgress: OnProgress): Promise<{ result: unknown; transfer: Transferable[] }> {
  if (request.type === 'init') {
    wasmReady = initWasm(request.cdn);
    await wasmReady;
    return { result: null, transfer: [] };
  }

  if (request.type === 'preview' || request.type === 'open') {
    onProgress({ step: 'File parser', fraction: null, bytes: 0 });
  }
  const wasm = await wasmReady;
  switch (request.type) {
    case 'preview': {
      const reader = await MapReader.open(wasm, request, onProgress);
      try {
        const result = await reader.fullOverview(onProgress);
        return { result, transfer: [result.heights.buffer] };
      } finally {
        reader.free();
      }
    }
    case 'open': {
      opened?.then((reader) => reader.free(), () => {});
      opened = MapReader.open(wasm, request, onProgress);
      const result = (await opened).overview();
      return { result, transfer: [result.heights.buffer] };
    }
    case 'relief': {
      if (!opened) throw new Error('No map is open');
      const result = await (await opened).relief(request.row, request.col, onProgress);
      return { result, transfer: [result.buffer] };
    }
    case 'water': {
      if (!opened) throw new Error('No map is open');
      return { result: await (await opened).water(onProgress), transfer: [] };
    }
    case 'terrainBlock': {
      if (!opened) throw new Error('No map is open');
      const reader = await opened;
      const result = await reader.terrainBlock(request.row, request.col);
      onProgress({ step: 'Terrain', fraction: null, bytes: reader.bytesRead });
      return { result, transfer: [result.heights.buffer, result.normals.buffer] };
    }
    case 'grass': {
      if (!opened) throw new Error('No map is open');
      const reader = await opened;
      const result = await reader.grass(request.row, request.col);
      onProgress({ step: 'Grass', fraction: null, bytes: reader.bytesRead });
      return { result, transfer: result.map(({ tufts }) => tufts.buffer) };
    }
    case 'ground': {
      if (!opened) throw new Error('No map is open');
      const reader = await opened;
      const result = await reader.ground(request.row, request.col);
      onProgress({ step: 'Ground', fraction: null, bytes: reader.bytesRead });
      const transfer: Transferable[] = result.masks.map((mask) => mask.buffer);
      if (result.light) transfer.push(result.light.buffer);
      return { result, transfer };
    }
    case 'lights': {
      if (!opened) throw new Error('No map is open');
      const reader = await opened;
      const result = await reader.lights(request.row, request.col);
      onProgress({ step: 'Ground', fraction: null, bytes: reader.bytesRead });
      return { result, transfer: result ? [result.buffer] : [] };
    }
    case 'buildings': {
      const result = mergeBuildings(request.models, (data) => wasm.parseBmd(data));
      const transfer = result.parts.flatMap((p) => [
        p.positions.buffer, p.normals.buffer, p.uvs.buffer, p.colors.buffer, p.nightColors.buffer, p.indices.buffer,
      ]);
      return { result, transfer };
    }
    case 'hulls': {
      const result = readHulls(request.models, wasm);
      return { result, transfer: result.buildings.flatMap((b) => [b.triangles.buffer, b.edges.buffer]) };
    }
    case 'tree': {
      const model = wasm.TreeModel.grow(request.data);
      try {
        const result = buildTree(model);
        const { bark, crown } = result;
        const transfer = [bark, crown].flatMap((mesh) => Object.values(mesh).map((array) => array.buffer));
        return { result, transfer };
      } finally {
        model.free();
      }
    }
  }
}

self.onmessage = async (e: MessageEvent<WorkerRequest & { id: number }>) => {
  const { id } = e.data;
  try {
    let last: LoadProgress | null = null;
    const { result, transfer } = await handle(e.data, (progress) => {
      const advanced = (progress.fraction ?? 0) - (last?.fraction ?? 0) >= 0.01
        || progress.bytes - (last?.bytes ?? 0) >= PROGRESS_BYTES;
      if (progress.step === last?.step && !advanced && progress.fraction !== 1) return;
      last = progress;
      self.postMessage({ id, type: 'progress', progress });
    });
    self.postMessage({ id, type: 'result', result }, transfer);
  } catch (err) {
    self.postMessage({ id, type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
