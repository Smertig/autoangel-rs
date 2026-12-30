/// <reference lib="webworker" />

// Parses maps and building models away from the main thread. Everything it
// returns is in scene space: the game's left-handed Z is negated.

import type { AutoangelModule } from '../types/autoangel';
import type { MapFiles } from './client-files';
import { readBody, responseSize } from '@shared/share/relay';
import { mergeBuildings } from './merge-buildings';
import type { BuildingInfo, LoadProgress, MapOverview, TerrainBlockData, WorkerRequest } from './worker-protocol';

type Terrain = ReturnType<AutoangelModule['parseTerrain']>;
type Blocks = ReturnType<AutoangelModule['TerrainBlocks']['open']>;

let wasmReady: Promise<AutoangelModule>;
/** Assigned as soon as a map is requested, so that the latest request wins. */
let opened: Promise<MapReader> | null = null;

async function initWasm(cdn: string): Promise<AutoangelModule> {
  const mod = await import(/* @vite-ignore */ `${cdn}/autoangel.js`);
  await mod.default(`${cdn}/autoangel_bg.wasm`);
  return mod as AutoangelModule;
}

type OnProgress = (progress: LoadProgress) => void;

async function bytes(files: MapFiles, name: string, onFraction?: (fraction: number) => void): Promise<Uint8Array> {
  const file = files.get(name.toLowerCase());
  if (!file) throw new Error(`${name} is missing`);
  if (typeof file !== 'string') return new Uint8Array(await file.arrayBuffer());
  const response = await fetch(file);
  if (!response.ok) throw new Error(`${name}: the host replied ${response.status}`);
  const size = responseSize(response);
  return readBody(response, (received) => { if (size) onFraction?.(received / size); });
}

class MapReader {
  private readonly subTerrains = new Map<number, Promise<Blocks>>();
  private freed = false;

  private constructor(
    private readonly wasm: AutoangelModule,
    private readonly files: MapFiles,
    private readonly terrain: Terrain,
    private readonly buildings: BuildingInfo[],
  ) {}

  static async open(wasm: AutoangelModule, name: string, files: MapFiles, onProgress: OnProgress): Promise<MapReader> {
    onProgress({ step: 'Building list', fraction: null });
    const [trn2, ecwld, ecbsd] = await Promise.all(
      ['trn2', 'ecwld', 'ecbsd'].map((ext) => bytes(files, `${name}.${ext}`)),
    );
    const buildings = wasm.parseMapScene(ecwld, ecbsd).buildings.map((b) => ({
      id: b.export_id,
      path: b.model_path,
      pos: [b.pos[0], b.pos[1], -b.pos[2]] as [number, number, number],
    }));
    return new MapReader(wasm, files, wasm.parseTerrain(trn2), buildings);
  }

  /** Heights of the whole map on a grid with at most `maxCells` cells along a side. */
  async overview(maxCells: number, onProgress: OnProgress): Promise<MapOverview> {
    const { block_grid: grid, block_rows: blockRows, block_cols: blockCols, sub_terrain_names } = this.terrain;
    let stride = 1;
    while (stride < grid && (Math.max(blockRows, blockCols) * grid) / stride > maxCells) stride *= 2;

    const perBlock = grid / stride;
    const cols = blockCols * perBlock + 1;
    const rows = blockRows * perBlock + 1;
    const heights = new Float32Array(rows * cols);
    const fractions = sub_terrain_names.map(() => 0);
    const load = (i: number) => this.subTerrain(i, (fraction) => {
      fractions[i] = fraction;
      const loaded = fractions.filter((f) => f === 1).length;
      onProgress({
        step: fractions.length > 1 ? `Terrain ${loaded}/${fractions.length}` : 'Terrain',
        fraction: fractions.reduce((sum, f) => sum + f, 0) / fractions.length,
      });
    });
    for (let i = 0; i < sub_terrain_names.length; i++) {
      // Files from a host arrive slowly one by one, so the next ones are requested early.
      for (let next = i + 1; next < Math.min(i + 4, sub_terrain_names.length); next++) {
        load(next).catch(() => {});
      }
      const blocks = await load(i);
      for (let j = 0; j < blocks.count; j++) {
        const block = blocks.read(j, grid);
        const source = block.heights;
        for (let r = 0; r <= perBlock; r++) {
          const target = (block.row * perBlock + r) * cols + block.col * perBlock;
          for (let c = 0; c <= perBlock; c++) {
            heights[target + c] = source[(r * (grid + 1) + c) * stride];
          }
        }
        block.free();
      }
    }
    return {
      width: this.terrain.width,
      length: this.terrain.length,
      blockSize: this.terrain.block_size,
      blockRows,
      blockCols,
      rows,
      cols,
      heights,
      buildings: this.buildings,
    };
  }

  async terrainBlock(row: number, col: number): Promise<TerrainBlockData> {
    const { block_grid: grid, block_cols: blockCols, sub_terrain_blocks: side } = this.terrain;
    const index = Math.floor(row / side) * (blockCols / side) + Math.floor(col / side);
    const blocks = await this.subTerrain(index);
    const block = blocks.read((row % side) * side + (col % side), grid);
    const heights = block.heights as Float32Array<ArrayBuffer>;
    const normals = block.normals as Float32Array<ArrayBuffer>;
    const { visible } = block;
    block.free();
    for (let i = 2; i < normals.length; i += 3) normals[i] = -normals[i];
    return { heights, normals, visible, grid };
  }

  /** Requests still in progress fail instead of opening more files that nobody would free. */
  free(): void {
    this.freed = true;
    for (const blocks of this.subTerrains.values()) blocks.then((b) => b.free(), () => {});
    this.subTerrains.clear();
  }

  private subTerrain(index: number, onFraction?: (fraction: number) => void): Promise<Blocks> {
    if (this.freed) return Promise.reject(new Error('The map is closed'));
    let blocks = this.subTerrains.get(index);
    if (!blocks) {
      blocks = bytes(this.files, `${this.terrain.sub_terrain_names[index]}.t2bk`, onFraction).then((data) => {
        onFraction?.(1);
        return this.wasm.TerrainBlocks.open(data);
      });
      // Let a later request try again.
      blocks.catch(() => this.subTerrains.delete(index));
      this.subTerrains.set(index, blocks);
    }
    return blocks;
  }
}

async function handle(request: WorkerRequest, onProgress: OnProgress): Promise<{ result: unknown; transfer: Transferable[] }> {
  if (request.type === 'init') {
    wasmReady = initWasm(request.cdn);
    await wasmReady;
    return { result: null, transfer: [] };
  }

  if (request.type === 'preview' || request.type === 'open') {
    onProgress({ step: 'File parser', fraction: null });
  }
  const wasm = await wasmReady;
  switch (request.type) {
    case 'preview': {
      const reader = await MapReader.open(wasm, request.name, request.files, onProgress);
      try {
        const result = await reader.overview(request.maxCells, onProgress);
        return { result, transfer: [result.heights.buffer] };
      } finally {
        reader.free();
      }
    }
    case 'open': {
      opened?.then((reader) => reader.free(), () => {});
      opened = MapReader.open(wasm, request.name, request.files, onProgress);
      const result = await (await opened).overview(request.maxCells, onProgress);
      return { result, transfer: [result.heights.buffer] };
    }
    case 'terrainBlock': {
      if (!opened) throw new Error('No map is open');
      const result = await (await opened).terrainBlock(request.row, request.col);
      return { result, transfer: [result.heights.buffer, result.normals.buffer] };
    }
    case 'buildings': {
      const result = mergeBuildings(request.models, (data) => wasm.parseBmd(data));
      const transfer = result.parts.flatMap((p) => [
        p.positions.buffer, p.normals.buffer, p.uvs.buffer, p.indices.buffer,
      ]);
      return { result, transfer };
    }
  }
}

self.onmessage = async (e: MessageEvent<WorkerRequest & { id: number }>) => {
  const { id } = e.data;
  try {
    let last: LoadProgress | null = null;
    const { result, transfer } = await handle(e.data, (progress) => {
      const advanced = (progress.fraction ?? 0) - (last?.fraction ?? 0) >= 0.01;
      if (progress.step === last?.step && !advanced) return;
      last = progress;
      self.postMessage({ id, type: 'progress', progress });
    });
    self.postMessage({ id, type: 'result', result }, transfer);
  } catch (err) {
    self.postMessage({ id, type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
