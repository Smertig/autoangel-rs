import type { AnimatedModel, Effect, Zone } from 'autoangel';
import type { MapFiles } from './client-files';
import type { WaterRect } from './water-rects';

export type Vec3 = [number, number, number];

/** Where a building stands and looks, in the game's coordinates. */
export interface BuildingPose {
  pos: Vec3;
  dir: Vec3;
  up: Vec3;
  /** How many times larger than in its `.bmd`, which may scale it too; 1 if absent. */
  size?: number;
}

/** A building that was added or changed in the editor. */
export interface EditedBuilding extends BuildingPose {
  /** Path in the archives; an added building is a copy of this model. */
  file: string;
  reflect: boolean;
  refract: boolean;
}

export interface BuildingInfo {
  id: number;
  /** `.bmd` path relative to `litmodels/<map name>/`; of an added building, the path in the archives. */
  path: string;
  /** In scene space. */
  pos: Vec3;
  /** Whether water shows it. */
  reflect: boolean;
  refract: boolean;
  /** Overrides the pose in the model. */
  edited?: EditedBuilding;
}

/** Trees that look the same. */
export interface TreeKind {
  /** `.spt` path in the archives. */
  model: string;
  /** Texture of leaves and fronds. */
  texture: string;
  /** In scene space. */
  positions: Vec3[];
}

export interface EffectPlace {
  /** `export_id` of the effect. */
  id: number;
  pos: Vec3;
  /** Where the Z axis of the effect points. */
  dir: Vec3;
  up: Vec3;
  scale: number;
  speed: number;
  alpha: number;
}

/** Effects from one file. */
export interface EffectKind {
  /** `.gfx` path as in the game's files, without the folder of effects. */
  path: string;
  /** When they play: 0 is by day, 1 is at night, 2 is always. */
  time: number;
  /** In the game's coordinates, unlike buildings and trees: so are the files. */
  places: EffectPlace[];
}

export interface ModelPlace {
  /** `export_id` of the model. */
  id: number;
  pos: Vec3;
  /** Where the Z axis of the model points. */
  dir: Vec3;
  up: Vec3;
  scale: number;
}

/** Animated models that play the same action. */
export interface ModelKind {
  /** `.ecm` path in the archives. */
  path: string;
  action: string;
  /** In the game's coordinates, as places of effects. */
  places: ModelPlace[];
}

/** Tufts of grass that look the same but for their size. */
export interface GrassKind {
  /** `.mox` path in the archives. */
  model: string;
  /** Opacity falls to zero at this distance from the camera, in meters. */
  range: number;
  /** How far wind bends the tips of tufts, relative to `GrassWind.sway`. */
  softness: number;
}

/** Grass of a kind on one block of the terrain. */
export interface GrassPatch {
  /** Index in `MapOverview.grass`. */
  kind: number;
  /** For each tuft: position in scene space, cosine and sine of its angle multiplied by its scale,
   * place in `GrassWind.sway`. */
  tufts: Float32Array<ArrayBuffer>;
}

export interface MapOverview {
  width: number;
  length: number;
  blockSize: number;
  blockRows: number;
  blockCols: number;
  /** Blocks along the side of a square that `ground` requests return. */
  groundBlocks: number;
  /** Blocks along the side of a square that `relief` requests return. */
  reliefBlocks: number;
  /** Size of the `heights` grid; row 0 is at the minimum scene Z. */
  rows: number;
  cols: number;
  /** NaN where the relief is not loaded yet. */
  heights: Float32Array<ArrayBuffer>;
  buildings: BuildingInfo[];
  trees: TreeKind[];
  effects: Effect[];
  models: AnimatedModel[];
  grass: GrassKind[];
  /** In the game's coordinates. */
  zones: Zone[];
  /** Empty until it is loaded. */
  water: WaterRect[];
}

export interface TerrainBlockData {
  grid: number;
  visible: boolean;
  heights: Float32Array<ArrayBuffer>;
  normals: Float32Array<ArrayBuffer>;
}

/** Textures of a square of the ground, from the bottom one up. */
export interface GroundData {
  layers: Array<{
    texture: string;
    /** 0: YZ with U along Z, 1: XZ, 2: XY; in the game's coordinates. */
    projection: number;
    scale: [number, number];
  }>;
  /** Side of the square mask images; 0 when there is only one layer. */
  maskSize: number;
  /** RGBA images: a channel holds the opacity of a layer, starting from the second one. */
  masks: Array<Uint8Array<ArrayBuffer>>;
  /** DDS image of the light by day; null when the map has none. */
  light: Uint8Array<ArrayBuffer> | null;
  /** Pixels on each side of it that belong to the neighboring squares. */
  lightBorder: number;
}

/** Meshes of several buildings that share a texture, in scene space. */
export interface MergedPart {
  texture: string;
  positions: Float32Array<ArrayBuffer>;
  normals: Float32Array<ArrayBuffer>;
  uvs: Float32Array<ArrayBuffer>;
  /** RGB of the baked daylight, half as bright as it is; in floats 1 is the brightest byte. */
  colors: Uint8Array<ArrayBuffer> | Float32Array<ArrayBuffer>;
  /** The same at night. */
  nightColors: Uint8Array<ArrayBuffer> | Float32Array<ArrayBuffer>;
  indices: Uint32Array<ArrayBuffer>;
  /** Which building the triangles belong to, by the first triangle, ascending. */
  owners: Array<{ firstTriangle: number; id: number }>;
}

export interface MergedBuildings {
  parts: MergedPart[];
  /**
   * Bounds of each building, and how it stands. `middle` is that of the model itself before it is
   * resized and placed, so that it stays at the same point of the building however it is turned.
   */
  boxes: Array<{ id: number; min: Vec3; max: Vec3; pose: BuildingPose; middle: Vec3 }>;
  errors: string[];
}

export interface BuildingModel {
  id: number;
  data: Uint8Array;
  /** Instead of the one in the file. */
  pose?: BuildingPose;
}

/** Collision of a building in scene space. */
export interface BuildingHulls {
  id: number;
  /** How the building stands. */
  pose: BuildingPose;
  /** Three points for each. */
  triangles: Float32Array<ArrayBuffer>;
  /** Two points for each. */
  edges: Float32Array<ArrayBuffer>;
}

interface TreeMesh {
  positions: Float32Array<ArrayBuffer>;
  normals: Float32Array<ArrayBuffer>;
  uvs: Float32Array<ArrayBuffer>;
  indices: Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer>;
}

/** A tree that stands on the origin, in scene space. */
export interface TreeData {
  /** File name with the extension of the artist's file. */
  barkTexture: string;
  bark: TreeMesh;
  /** Vertices are moved by `corners` to the right and up on the screen. */
  crown: TreeMesh & {
    corners: Float32Array<ArrayBuffer>;
    /** How the wind turns the corners: phase, throw and frequency (see `TreeWind`). */
    rocking: Float32Array<ArrayBuffer>;
  };
}

/** What is being done to open a map. */
export interface LoadProgress {
  step: string;
  /** 0 to 1, or null while it is unknown. */
  fraction: number | null;
  /** Size of the map's files read so far. */
  bytes: number;
}

export type WorkerRequest =
  | { type: 'init'; cdn: string }
  | { type: 'preview' | 'open'; name: string; files: MapFiles; maxCells: number }
  /** Heights of a square of `reliefBlocks` × `reliefBlocks` blocks, with the edges, for the overview. */
  | { type: 'relief'; row: number; col: number }
  | { type: 'water' }
  | { type: 'terrainBlock'; row: number; col: number }
  /** Tufts on a block of the terrain. */
  | { type: 'grass'; row: number; col: number }
  /** Row and column of a square of `groundBlocks` × `groundBlocks` blocks. */
  | { type: 'ground'; row: number; col: number }
  /** Light on the same square as one DDS image: at the top by day, at the bottom at night. */
  | { type: 'lights'; row: number; col: number }
  | { type: 'buildings' | 'hulls'; models: BuildingModel[] }
  /** Contents of an `.spt` file. */
  | { type: 'tree'; data: Uint8Array };
