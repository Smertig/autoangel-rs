import type { MapFiles } from './client-files';

export type Vec3 = [number, number, number];

export interface BuildingInfo {
  id: number;
  /** `.bmd` path relative to `litmodels/<map name>/`. */
  path: string;
  /** In scene space. */
  pos: Vec3;
}

export interface MapOverview {
  width: number;
  length: number;
  blockSize: number;
  blockRows: number;
  blockCols: number;
  /** Size of the `heights` grid; row 0 is at the minimum scene Z. */
  rows: number;
  cols: number;
  heights: Float32Array<ArrayBuffer>;
  buildings: BuildingInfo[];
}

export interface TerrainBlockData {
  grid: number;
  visible: boolean;
  heights: Float32Array<ArrayBuffer>;
  normals: Float32Array<ArrayBuffer>;
}

/** Meshes of several buildings that share a texture, in scene space. */
export interface MergedPart {
  texture: string;
  positions: Float32Array<ArrayBuffer>;
  normals: Float32Array<ArrayBuffer>;
  uvs: Float32Array<ArrayBuffer>;
  indices: Uint32Array<ArrayBuffer>;
  /** Which building the triangles belong to, by the first triangle, ascending. */
  owners: Array<{ firstTriangle: number; id: number }>;
}

export interface MergedBuildings {
  parts: MergedPart[];
  boxes: Array<{ id: number; min: Vec3; max: Vec3 }>;
  errors: string[];
}

export interface BuildingModel {
  id: number;
  data: Uint8Array;
}

/** What is being done to open a map. */
export interface LoadProgress {
  step: string;
  /** 0 to 1, or null while it is unknown. */
  fraction: number | null;
}

export type WorkerRequest =
  | { type: 'init'; cdn: string }
  | { type: 'preview' | 'open'; name: string; files: MapFiles; maxCells: number }
  | { type: 'terrainBlock'; row: number; col: number }
  | { type: 'buildings'; models: BuildingModel[] };
