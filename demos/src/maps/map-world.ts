import type { AnimatedModel, Effect } from 'autoangel';
import type * as ThreeModule from 'three';
import type { PackageView } from '@shared/package';
import { ensureThree, getThree } from '@shared/components/model-viewer/internal/three';
import { getViewer, type Viewer } from '@shared/components/model-viewer/internal/viewer';
import type { AutoangelModule } from '../types/autoangel';
import { Backdrop, createGrid, gridHeight } from './backdrop';
import { BlockStreamer } from './block-streamer';
import { BuildingMaterials } from './building-materials';
import { BuildingPreview, buildingMatrix, buildingRanges, poseChange } from './building-preview';
import { sketchBuildings, type PaperUniforms } from './building-sketch';
import { Colliders } from './colliders';
import { groupEffects } from './effect-kinds';
import { EffectMarkers, type MarkedEffect } from './effect-markers';
import { Effects } from './effects';
import { MapCamera, type CameraView } from './map-camera';
import { Fades } from './fades';
import { GameSpace } from './game-space';
import { Gizmo, type GizmoDrag } from './gizmo';
import { Grass } from './grass';
import { MapGestures } from './map-gestures';
import { groupModels } from './model-kinds';
import { Models } from './models';
import { heightRange, PALETTES, type Theme } from './relief';
import { GroundMaterials } from './ground-materials';
import { buildingPath, flipZ } from './location';
import { createTerrainMaterial, setTerrainTheme } from './terrain-material';
import { type OutlinedMesh, SelectionOutline } from './selection-outline';
import { Sky } from './sky';
import { TextureLoader } from './texture-loader';
import { sketchCrowns } from './crown-sketch';
import { Trees } from './trees';
import { Water } from './water';
import type { WaterRect } from './water-rects';
import { TreeWind } from './wind';
import { Daylight } from './zones';
import type {
  BuildingHulls, BuildingInfo, BuildingModel, BuildingPose, GrassPatch, GroundData, MapOverview, MergedBuildings, TerrainBlockData, TreeData, Vec3,
} from './worker-protocol';

const TERRAIN_RADIUS = 700;
/** For buildings and trees. */
const OBJECT_RADIUS = 650;
/** Restream after the camera target has moved this far, in meters. */
const STREAM_STEP = 16;
/** Colors and the plan follow the arriving relief this often. */
const RELIEF_REFRESH_MS = 1000;
/**
 * Up to the first height above the ground, in meters, the fog and the sky are the game's. Above the
 * second one the map is on paper.
 */
const GAME_HEIGHT = 100;
const PAPER_HEIGHT = 350;

export interface MapSource {
  relief(row: number, col: number): Promise<Float32Array>;
  water(): Promise<WaterRect[]>;
  terrainBlock(row: number, col: number): Promise<TerrainBlockData>;
  ground(row: number, col: number): Promise<GroundData>;
  lights(row: number, col: number): Promise<GroundData['light']>;
  grass(row: number, col: number): Promise<GrassPatch[]>;
  mergeBuildings(models: BuildingModel[]): Promise<MergedBuildings>;
  readHulls(models: BuildingModel[]): Promise<{ buildings: BuildingHulls[]; errors: string[] }>;
  growTree(data: Uint8Array): Promise<TreeData>;
}

export interface MapWorldOptions {
  container: HTMLElement;
  wasm: AutoangelModule;
  name: string;
  /** Without the relief and water: they are filled in as they load. */
  map: MapOverview;
  /** Where to look first; the most built-up part of the map by default. */
  start: { view?: CameraView; id?: number };
  source: MapSource;
  theme: Theme;
  /** After every change of the camera or of what is loaded. */
  onFrame: () => void;
  /** Once the ground at the start is there. */
  onStart: () => void;
  /** After more of the relief or water has loaded. */
  onRelief: () => void;
  /** A part of the relief or water failed to load. */
  onError: (error: unknown) => void;
}

/** What is selected on the map. */
export type Selection = { kind: 'building' | 'model' | 'effect'; id: number };

/** A point of a building or of the ground in scene space. */
export interface Surface {
  point: Vec3;
  isGround: boolean;
}

interface ReliefSquare {
  row: number;
  col: number;
  heights: Float32Array;
}

interface TerrainMesh {
  mesh: ThreeModule.Mesh;
  row: number;
  col: number;
}

interface BuildingBlock {
  meshes: ThreeModule.Mesh[];
  textures: string[];
  buildings: Map<number, BuiltBuilding>;
}

/** A building in the meshes of a block. */
interface BuiltBuilding {
  box: ThreeModule.Box3;
  pose: BuildingPose;
  /** See `MergedBuildings`. */
  middle: Vec3;
  /** See `BuildingInfo`. */
  edited: BuildingInfo['edited'];
  meshes: ThreeModule.Mesh[];
}

/** A building that is being moved. */
interface MovedBuilding {
  id: number;
  pose: BuildingPose;
  /** It is shown there only until its block has loaded again, if it has to. */
  ending: boolean;
  /** Absent until its block loads. Stays when the building leaves the block for another one, which is still loading. */
  shown: { built: BuiltBuilding; preview: BuildingPreview } | null;
}

/** The point to look at first: the building nearest to the middle of the densest quarter. */
export function findCenter(buildings: BuildingInfo[]): Vec3 | null {
  const CELL = 128;
  const cells = new Map<string, BuildingInfo[]>();
  for (const building of buildings) {
    const key = `${Math.floor(building.pos[0] / CELL)}:${Math.floor(building.pos[2] / CELL)}`;
    const cell = cells.get(key);
    if (cell) cell.push(building);
    else cells.set(key, [building]);
  }
  let densest: BuildingInfo[] = [];
  for (const cell of cells.values()) if (cell.length > densest.length) densest = cell;
  if (densest.length === 0) return null;
  const mean = (k: number) => densest.reduce((sum, b) => sum + b.pos[k], 0) / densest.length;
  const [x, z] = [mean(0), mean(2)];
  const distance = (b: BuildingInfo) => Math.hypot(b.pos[0] - x, b.pos[2] - z);
  return densest.reduce((a, b) => (distance(b) < distance(a) ? b : a)).pos;
}

function toBounds(box: ThreeModule.Box3 | undefined): { min: Vec3; max: Vec3 } | null {
  return box ? { min: box.min.toArray(), max: box.max.toArray() } : null;
}

export class MapWorld {
  private readonly THREE: typeof ThreeModule;
  private readonly viewer: Viewer;
  private readonly scene: ThreeModule.Scene;
  readonly camera: MapCamera;
  private readonly gestures: MapGestures;
  private readonly fades: Fades;
  private readonly terrainMaterial: ThreeModule.ShaderMaterial;
  private readonly ground: GroundMaterials;
  private readonly daylight: Daylight;
  private readonly sky: Sky;
  private readonly mist: ThreeModule.Color;
  private readonly water: Water;
  private waterLoading = true;
  /** Settles after loading, whether water was loaded or not. */
  private readonly waterLoaded: Promise<void>;
  private readonly backdrop: Backdrop;
  private readonly relief: BlockStreamer<ReliefSquare>;
  private reliefTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly start: CameraView;
  private started = false;
  private readonly terrain: BlockStreamer<TerrainMesh>;
  private buildingsById: Map<number, BuildingInfo>;
  /** The buildings by the number of their block. */
  private buildingsByBlock: Map<number, BuildingInfo[]>;
  /** Those in loaded blocks. */
  private readonly built = new Map<number, BuiltBuilding>();
  private moved: MovedBuilding | null = null;
  private readonly buildingMeshes = new Set<ThreeModule.Object3D>();
  private buildings: BlockStreamer<BuildingBlock> | null = null;
  private materials: BuildingMaterials[] = [];
  private collidersShown = false;
  private colliders: Colliders | null = null;
  /** Absent until the archives have loaded. */
  private readBuildings: ((row: number, col: number) => Promise<BuildingModel[]>) | null = null;
  private trees: Trees | null = null;
  private grass: Grass | null = null;
  private readonly space: GameSpace;
  private readonly outline: SelectionOutline;
  private selection: Selection | null = null;
  private gizmo: Gizmo | null = null;
  private gizmoShown = false;
  private effects: Effects | null = null;
  private models: Models | null = null;
  /** What `models` show. */
  private placedModels: readonly AnimatedModel[];
  /** What `effects` show. */
  private placedEffects: readonly Effect[];
  /** Only while they are shown. */
  private markers: EffectMarkers | null = null;
  private archiveBytes = 0;
  private night = 0;
  private streamed: ThreeModule.Vector2 | null = null;
  private disposed = false;

  static async create(options: MapWorldOptions): Promise<MapWorld> {
    await ensureThree();
    return new MapWorld(options);
  }

  private constructor(private readonly options: MapWorldOptions) {
    const { THREE } = getThree();
    this.THREE = THREE;
    const { container, map, source, theme } = options;
    this.placedModels = map.models;
    this.placedEffects = map.effects;
    this.buildingsById = new Map(map.buildings.map((b) => [b.id, b]));
    this.buildingsByBlock = this.groupByBlock(map.buildings);

    const v = getViewer(container, { stencil: true });
    this.viewer = v;
    const pixelRatio = Math.min(window.devicePixelRatio, 1.5);
    v.renderer.setPixelRatio(pixelRatio);

    this.scene = new THREE.Scene();
    this.mist = new THREE.Color();
    this.scene.fog = new THREE.Fog(0);
    this.scene.background = this.scene.fog.color;
    const sun = new THREE.Vector3(-0.64, 0.78, -0.42).normalize();
    const light = new THREE.DirectionalLight('#fff0d0', 2.6);
    light.position.copy(sun);
    this.scene.add(light, new THREE.HemisphereLight('#f3efe0', '#7d8a80', 2));

    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.daylight = new Daylight(THREE, map.zones, reducedMotion);
    this.terrainMaterial = createTerrainMaterial(THREE, sun, pixelRatio, this.daylight.uniforms.zoneFog);

    v.scene = this.scene;
    const requestRender = () => v.requestRender();
    this.camera = new MapCamera(THREE, {
      map, reducedMotion, requestRender,
      aspect: (container.clientWidth || 1) / (container.clientHeight || 1),
    });
    v.camera = this.camera.object;
    this.gestures = new MapGestures(
      THREE, v.renderer.domElement, this.camera, (ray) => this.surface(ray)?.point ?? null,
      { smooth: !reducedMotion, requestRender },
    );
    this.fades = new Fades(reducedMotion);
    this.backdrop = new Backdrop(THREE, map, this.terrainMaterial, this.scene);
    this.water = new Water(THREE, this.terrainMaterial, this.daylight.uniforms, this.fades);
    this.addWater();
    this.sky = new Sky(THREE, () => v.requestRender());
    this.sky.mesh.renderOrder = -3;
    this.scene.add(this.sky.mesh);
    v.isAuxAnimating = () => this.fades.active || this.camera.active || this.gestures.active
      || (this.trees?.active ?? false) || (this.grass?.active ?? false)
      || this.daylight.active || this.sky.active(this.camera.object)
      || (this.effects?.active ?? false) || (this.models?.active ?? false);
    v.onFrameUpdate = () => this.update();
    this.space = new GameSpace(THREE);
    this.outline = new SelectionOutline(THREE);
    this.scene.onAfterRender = () => {
      this.space.render(v.renderer);
      this.outline.render(v.renderer, this.camera.object, this.selectedMeshes());
      this.placeGizmo()?.render(v.renderer);
      this.markers?.render(v.renderer, this.camera.object, this.selectedEffect);
    };

    this.ground = new GroundMaterials(THREE, {
      base: this.terrainMaterial,
      groundBlocks: map.groundBlocks,
      blockSize: map.blockSize,
      width: map.width,
      length: map.length,
      fades: this.fades,
      night: this.daylight.uniforms.night,
      load: (row, col) => source.ground(row, col),
      loadLights: (row, col) => source.lights(row, col),
      onLoad: () => v.requestRender(),
    });
    this.terrain = new BlockStreamer<TerrainMesh>({
      grid: { rows: map.blockRows, cols: map.blockCols, blockSize: map.blockSize },
      radius: TERRAIN_RADIUS,
      concurrency: 8,
      load: async (row, col) => ({
        mesh: this.createTerrainBlock(row, col, await source.terrainBlock(row, col)), row, col,
      }),
      show: ({ mesh }) => { this.scene.add(mesh); v.requestRender(); },
      dispose: ({ mesh, row, col }) => {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        this.ground.release(row, col);
        v.requestRender();
      },
      onError: (e) => { console.warn('[maps] Terrain block failed:', e); v.requestRender(); },
    });
    this.relief = new BlockStreamer<ReliefSquare>({
      grid: {
        rows: map.blockRows / map.reliefBlocks,
        cols: map.blockCols / map.reliefBlocks,
        blockSize: map.blockSize * map.reliefBlocks,
      },
      radius: Infinity,
      concurrency: 2,
      load: async (row, col) => ({ row, col, heights: await source.relief(row, col) }),
      show: ({ row, col, heights }) => this.showRelief(row, col, heights),
      // It stays until the map is closed.
      dispose: () => {},
      onError: (e) => {
        if (this.disposed) return;
        options.onError(e);
        v.requestRender();
      },
    });
    this.setTheme(theme);

    const building = options.start.id === undefined ? undefined : this.buildingsById.get(options.start.id);
    this.start = options.start.view ?? (building ? this.camera.viewOf(building.pos, 90) : this.home());
    const { eye, target } = this.start;
    this.camera.unknownGround = Math.min(eye[1], target[1]) - 10;
    this.camera.setView(this.start);
    // Then it follows the target.
    this.relief.moveTo(eye[0], -eye[2]);
    this.waterLoaded = this.loadWater();
  }

  /** How much is still being loaded: the map in low detail, then blocks and textures around the camera. */
  get pending(): {
    relief: number; water: number; terrain: number; buildings: number; trees: number; grass: number;
    colliders: number; effects: number; models: number; textures: number;
  } {
    return {
      relief: this.relief.pending,
      water: Number(this.waterLoading),
      terrain: this.terrain.pending,
      buildings: this.buildings?.pending ?? 0,
      colliders: this.colliders?.pending ?? 0,
      trees: this.trees?.pending ?? 0,
      grass: this.grass?.pending ?? 0,
      effects: this.effects?.pending ?? 0,
      models: this.models?.pending ?? 0,
      textures: this.materials.reduce((sum, { pending }) => sum + pending, this.ground.pending + this.water.pending + this.sky.pending),
    };
  }

  /** Size of the files read from archives, unpacked. */
  get archivesLoaded(): number {
    return this.archiveBytes;
  }

  /** Start drawing buildings, trees, grass, effects, models and ground textures once their archives have loaded. */
  async showArchives(archives: PackageView): Promise<void> {
    const { DDSLoader } = await import('three/addons/loaders/DDSLoader.js');
    if (this.disposed || this.buildings) return;
    const { map, name, source, wasm } = this.options;
    const { viewer: v, THREE } = this;

    const pkg: PackageView = {
      ...archives,
      read: async (path) => {
        const data = await archives.read(path);
        this.archiveBytes += data?.length ?? 0;
        return data;
      },
    };
    const textures = new TextureLoader(THREE, DDSLoader, v.renderer, wasm, pkg);
    const wind = new TreeWind();
    const sketchTreeCrowns: typeof sketchBuildings = (...args) => sketchCrowns(...args, wind);
    const [materials, bark, crowns] = [
      { sketch: sketchBuildings, baked: true },
      { sketch: sketchBuildings, baked: false },
      { sketch: sketchTreeCrowns, baked: false },
    ].map((options) => new BuildingMaterials(
      THREE, textures, this.terrainMaterial.uniforms as unknown as PaperUniforms, this.daylight.uniforms, this.fades,
      () => v.requestRender(), options,
    ));
    this.sky.start(textures);
    this.ground.start(textures);
    void this.waterLoaded.then(() => this.water.loadTexture(textures)).then(() => v.requestRender());
    this.materials = [materials, bark, crowns];
    this.trees = new Trees(THREE, {
      kinds: map.trees,
      radius: OBJECT_RADIUS,
      scene: this.scene,
      space: this.space,
      wind,
      load: async ({ model }) => {
        const data = await pkg.read(model);
        if (!data) throw new Error('The archives have no such file');
        return source.growTree(data);
      },
      bark,
      crowns,
      onChange: () => v.requestRender(),
    });
    this.grass = new Grass(THREE, {
      grid: { rows: map.blockRows, cols: map.blockCols, blockSize: map.blockSize },
      kinds: map.grass,
      scene: this.scene,
      load: (row, col) => source.grass(row, col),
      ground: this.ground,
      wasm, pkg, textures,
      fades: this.fades,
      onChange: () => v.requestRender(),
    });
    this.effects = new Effects(THREE, {
      space: this.space, night: this.daylight.uniforms.night, kinds: groupEffects(this.placedEffects), wasm, pkg,
      onChange: () => v.requestRender(),
    });
    this.models = new Models(THREE, {
      scene: this.scene, space: this.space, light: this.daylight.uniforms,
      kinds: groupModels(this.placedModels), wasm, pkg,
      onChange: () => v.requestRender(),
    });
    this.readBuildings = async (row, col) => {
      const infos = this.buildingsByBlock.get(row * map.blockCols + col) ?? [];
      const models = await Promise.all(
        infos.map(async (info) => ({ id: info.id, data: await pkg.read(buildingPath(name, info)), pose: info.edited })),
      );
      const missing = models.filter((m) => m.data === null).length;
      if (missing > 0) console.warn(`[maps] ${missing} of ${models.length} building models are missing`);
      return models.filter((m): m is typeof m & BuildingModel => m.data !== null);
    };
    this.buildings = new BlockStreamer<BuildingBlock>({
      grid: { rows: map.blockRows, cols: map.blockCols, blockSize: map.blockSize },
      radius: OBJECT_RADIUS,
      concurrency: 4,
      load: async (row, col) => {
        const infos = this.buildingsByBlock.get(row * map.blockCols + col) ?? [];
        if (infos.length === 0) return { meshes: [], textures: [], buildings: new Map() };
        const merged = await source.mergeBuildings(await this.readBuildings!(row, col));
        for (const error of merged.errors) console.warn('[maps] Building failed:', error);
        return this.createBuildingBlock(merged, materials, infos);
      },
      show: (block) => {
        for (const mesh of block.meshes) {
          this.scene.add(mesh);
          this.buildingMeshes.add(mesh);
        }
        block.buildings.forEach((building, id) => this.built.set(id, building));
        this.updateMoved();
        v.requestRender();
      },
      dispose: (block) => {
        for (const mesh of block.meshes) {
          this.scene.remove(mesh);
          this.buildingMeshes.delete(mesh);
          mesh.geometry.dispose();
        }
        block.textures.forEach((path) => materials.release(path));
        // A moved building may already be in another block.
        block.buildings.forEach((building, id) => { if (this.built.get(id) === building) this.built.delete(id); });
        this.updateMoved();
        v.requestRender();
      },
      onError: (e) => { console.warn('[maps] Buildings of a block failed:', e); v.requestRender(); },
    });
    this.updateColliders();
    this.streamed = null;
    v.requestRender();
  }

  /** Draw what characters collide with. */
  showColliders(shown: boolean): void {
    if (this.disposed) return;
    this.collidersShown = shown;
    this.updateColliders();
    this.viewer.requestRender();
  }

  private updateColliders(): void {
    const { map, source } = this.options;
    const { readBuildings } = this;
    if (!this.collidersShown) {
      this.colliders?.dispose();
      this.colliders = null;
    } else if (!this.colliders && readBuildings) {
      this.colliders = new Colliders(this.THREE, {
        grid: { rows: map.blockRows, cols: map.blockCols, blockSize: map.blockSize },
        radius: OBJECT_RADIUS,
        scene: this.scene,
        load: async (row, col) => {
          const models = await readBuildings(row, col);
          if (models.length === 0) return [];
          const { buildings, errors } = await source.readHulls(models);
          for (const error of errors) console.warn('[maps] Collision failed:', error);
          return buildings;
        },
        getPose: (id) => {
          // Once it ends, `edited` has the new pose, if there is one.
          if (this.moved?.id === id && !this.moved.ending) return this.moved.pose;
          const info = this.buildingsById.get(id);
          return info ? info.edited : null;
        },
        onChange: () => this.viewer.requestRender(),
      });
      // It starts to load with the next frame.
      this.streamed = null;
    }
  }

  setTheme(theme: Theme): void {
    this.mist.set(PALETTES[theme].mist);
    setTerrainTheme(this.THREE, this.terrainMaterial, theme);
    this.water.setTheme(theme);
    this.viewer.requestRender();
  }

  /** Whether the night waits for its light and sky to load. */
  get nightLoading(): boolean {
    return this.night > 0 && this.daylight.night === 0;
  }

  /** From 0 by day to 1 at night; everything gets there gradually from where it is. */
  setNight(night: number): void {
    this.night = night;
    this.ground.setNight(night > 0);
    this.sky.night = night > 0;
    this.viewer.requestRender();
  }

  /** A view of the most built-up part of the map. */
  home(): CameraView {
    const center = findCenter(this.options.map.buildings) ?? [0, 0, 0];
    return this.camera.viewOf(center, 150);
  }

  /** Look at an object from nearby. */
  frame({ kind, id }: Selection): void {
    if (kind === 'building') {
      const building = this.buildingsById.get(id);
      if (building) this.frameBox(this.buildingBox(id), building.pos, 90);
    } else {
      const object = this.placed(kind).find(({ export_id }) => export_id === id);
      if (object) this.frameBox(kind === 'model' ? this.modelBox(id) : undefined, flipZ(object.pos), 20);
    }
  }

  private placed(kind: 'model' | 'effect'): ReadonlyArray<AnimatedModel | Effect> {
    return kind === 'model' ? this.placedModels : this.placedEffects;
  }

  /** Look at what is at `pos` from a distance that suits its bounds, if they are known. */
  private frameBox(box: ThreeModule.Box3 | undefined, pos: Vec3, distance: number): void {
    if (!box) {
      this.camera.flyTo(this.camera.viewOf(pos, distance));
      return;
    }
    const size = box.getSize(new this.THREE.Vector3()).length();
    this.camera.flyTo(this.camera.viewOf(box.getCenter(new this.THREE.Vector3()).toArray(), Math.max(12, size * 1.5)));
  }

  /** Show other buildings instead of those of the map. Only blocks where something differs load again. */
  setBuildings(buildings: readonly BuildingInfo[]): void {
    if (this.disposed) return;
    const before = this.buildingsByBlock;
    this.buildingsById = new Map(buildings.map((b) => [b.id, b]));
    this.buildingsByBlock = this.groupByBlock(buildings);
    const { blockCols } = this.options.map;
    for (const key of new Set([...before.keys(), ...this.buildingsByBlock.keys()])) {
      const [old, now] = [before.get(key) ?? [], this.buildingsByBlock.get(key) ?? []];
      const same = old.length === now.length && old.every((b, i) => b.id === now[i].id && b.edited === now[i].edited);
      if (same) continue;
      const [row, col] = [Math.floor(key / blockCols), key % blockCols];
      this.buildings?.refresh(row, col);
      this.colliders?.refresh(row, col);
    }
    this.viewer.requestRender();
  }

  /**
   * Show a building in another pose while it is being changed. With null it goes back, or stays
   * until its block has loaded again if `setBuildings` has moved it there.
   */
  previewBuilding(id: number, pose: BuildingPose | null): void {
    if (this.disposed) return;
    if (pose) {
      if (this.moved?.id !== id) this.stopMoving();
      this.moved = { id, pose, ending: false, shown: this.moved?.shown ?? null };
      this.updateMoved();
    } else if (this.moved?.id === id) this.moved.ending = true;
    this.viewer.requestRender();
  }

  private updateMoved(): void {
    const { moved } = this;
    if (!moved) return;
    const built = this.built.get(moved.id);
    const info = this.buildingsById.get(moved.id);
    if (moved.ending && (built ? built.edited === info?.edited : !info)) {
      this.stopMoving();
      return;
    }
    if (built && moved.shown?.built !== built) {
      this.hideMoved();
      moved.shown = { built, preview: new BuildingPreview(this.THREE, this.scene, this.materials[0], moved.id, built.meshes) };
    }
    moved.shown?.preview.place(poseChange(this.THREE, moved.shown.built.pose, moved.pose));
  }

  private stopMoving(): void {
    this.hideMoved();
    this.moved = null;
  }

  private hideMoved(): void {
    const { moved } = this;
    if (!moved?.shown) return;
    // A block that is out of date is about to be replaced, and until then has the building in its old place.
    moved.shown.preview.dispose(moved.shown.built.edited === this.buildingsById.get(moved.id)?.edited);
    moved.shown = null;
  }

  private groupByBlock(buildings: readonly BuildingInfo[]): Map<number, BuildingInfo[]> {
    const { map } = this.options;
    const byBlock = new Map<number, BuildingInfo[]>();
    const clamp = (value: number, count: number) => Math.min(count - 1, Math.max(0, Math.floor(value)));
    for (const building of buildings) {
      const row = clamp((building.pos[2] + map.length / 2) / map.blockSize, map.blockRows);
      const col = clamp((building.pos[0] + map.width / 2) / map.blockSize, map.blockCols);
      const key = row * map.blockCols + col;
      const block = byBlock.get(key);
      if (block) block.push(building);
      else byBlock.set(key, [building]);
    }
    return byBlock;
  }

  /** Show other animated models instead of those of the map. */
  setModels(models: readonly AnimatedModel[]): void {
    if (this.disposed) return;
    this.placedModels = models;
    this.models?.setKinds(groupModels(models));
    this.viewer.requestRender();
  }

  /** Show other effects instead of those of the map. */
  setEffects(effects: readonly Effect[]): void {
    if (this.disposed) return;
    this.placedEffects = effects;
    this.effects?.setKinds(groupEffects(effects));
    if (this.markers) this.markers.effects = this.markedEffects();
    this.viewer.requestRender();
  }

  /** Mark effects near the camera, so that they can be selected. */
  showMarkers(shown: boolean): void {
    if (this.disposed || shown === (this.markers !== null)) return;
    this.markers?.dispose();
    this.markers = shown ? new EffectMarkers(this.THREE, this.markedEffects()) : null;
    this.viewer.requestRender();
  }

  private markedEffects(): MarkedEffect[] {
    return this.placedEffects.map(({ export_id, pos }) => ({ id: export_id, pos: flipZ(pos) }));
  }

  private get selectedEffect(): number | null {
    return this.selection?.kind === 'effect' ? this.selection.id : null;
  }

  /** In scene space; undefined unless the model is loaded. */
  private modelBox(id: number): ThreeModule.Box3 | undefined {
    const { THREE } = this;
    return this.models?.box(id)?.clone().applyMatrix4(new THREE.Matrix4().makeScale(1, 1, -1));
  }

  /** Bounds of a building in scene space; null unless it is loaded. */
  bounds(id: number): { min: Vec3; max: Vec3 } | null {
    return toBounds(this.buildingBox(id));
  }

  /** The point of a building that it turns around, in scene space, if it stood so; null unless it is loaded. */
  middleAt(id: number, pose: BuildingPose): Vec3 | null {
    const middle = this.builtOf(id)?.middle;
    return middle ? flipZ(new this.THREE.Vector3(...middle).applyMatrix4(buildingMatrix(this.THREE, pose)).toArray()) : null;
  }

  /** Bounds of a building in scene space, if it stood so; null unless it is loaded. */
  boundsAt(id: number, pose: BuildingPose): { min: Vec3; max: Vec3 } | null {
    return toBounds(this.boxAt(id, pose));
  }

  private buildingBox(id: number): ThreeModule.Box3 | undefined {
    return this.moved?.id === id ? this.boxAt(id, this.moved.pose) : this.built.get(id)?.box;
  }

  private builtOf(id: number): BuiltBuilding | undefined {
    return this.built.get(id) ?? (this.moved?.id === id ? this.moved.shown?.built : undefined);
  }

  private boxAt(id: number, pose: BuildingPose): ThreeModule.Box3 | undefined {
    const built = this.builtOf(id);
    return built?.box.clone().applyMatrix4(poseChange(this.THREE, built.pose, pose));
  }

  /** The same for an animated model. */
  modelBounds(id: number): { min: Vec3; max: Vec3 } | null {
    return toBounds(this.modelBox(id));
  }

  /** Height of the ground in full detail, also far from the camera; null outside of the map. */
  async groundHeight(x: number, z: number): Promise<number | null> {
    const { width, length, blockSize, blockRows, blockCols } = this.options.map;
    const [right, down] = [(x + width / 2) / blockSize, (z + length / 2) / blockSize];
    if (right < 0 || right > blockCols || down < 0 || down > blockRows) return null;
    const col = Math.min(blockCols - 1, Math.floor(right));
    const row = Math.min(blockRows - 1, Math.floor(down));
    const { heights, grid } = await this.options.source.terrainBlock(row, col);
    return gridHeight(heights, grid + 1, (right - col) * grid, (down - row) * grid);
  }

  /** The building under a point of the page. */
  pick(clientX: number, clientY: number): number | null {
    const hit = this.hitBuilding(this.rayAt(clientX, clientY));
    if (!hit) return null;
    const owners = hit.object.userData.owners as Array<{ firstTriangle: number; id: number }>;
    const next = owners.findIndex((o) => o.firstTriangle > hit.faceIndex!);
    return owners[next === -1 ? owners.length - 1 : next - 1].id;
  }

  /** The animated model under a point of the page, if nothing is before it. */
  pickModel(clientX: number, clientY: number): number | null {
    const raycaster = this.rayAt(clientX, clientY);
    const model = this.models?.pick(raycaster);
    if (!model) return null;
    const surface = this.surface(raycaster.ray)?.point;
    // The ground is in low detail and may cover the feet.
    return surface && surface.distanceTo(raycaster.ray.origin) < model.distance - 1 ? null : model.id;
  }

  /** The effect whose marker is at a point of the page. */
  private pickEffect(clientX: number, clientY: number): number | null {
    const camera = this.camera.object;
    return this.markers?.pick(camera, clientX, clientY, (pos) => this.toPage(pos), () => {
      const raycaster = this.rayAt(clientX, clientY);
      const { ray } = raycaster;
      const surface = this.surface(ray)?.point.distanceTo(ray.origin) ?? Infinity;
      return Math.min(surface, this.models?.pick(raycaster)?.distance ?? Infinity);
    }, this.selectedEffect) ?? null;
  }

  /** What a click at a point of the page selects while the map is edited. */
  pickAny(clientX: number, clientY: number): Selection | null {
    const effect = this.pickEffect(clientX, clientY);
    if (effect !== null) return { kind: 'effect', id: effect };
    const model = this.pickModel(clientX, clientY);
    if (model !== null) return { kind: 'model', id: model };
    const building = this.pick(clientX, clientY);
    return building === null ? null : { kind: 'building', id: building };
  }

  /** The building or the ground, in low detail, under a point of the page. */
  surfaceAt(clientX: number, clientY: number): Surface | null {
    const hit = this.surface(this.rayAt(clientX, clientY).ray);
    return hit && { point: hit.point.toArray(), isGround: hit.isGround };
  }

  /** What is under a point of the map, which may stand a little inside of it. */
  floorUnder([x, y, z]: Vec3): Surface {
    const { THREE } = this;
    const ground = this.camera.groundAt(x, z);
    const roof = this.hitBuilding(new THREE.Raycaster(new THREE.Vector3(x, y + 0.5, z), new THREE.Vector3(0, -1, 0)));
    const isGround = !roof || roof.point.y < ground;
    return { point: [x, isGround ? ground : roof.point.y, z], isGround };
  }

  /** Where a point of the map is on the page; null when it is behind the camera. */
  toPage(pos: Vec3): { x: number; y: number } | null {
    const point = new this.THREE.Vector3(...pos).project(this.camera.object);
    if (point.z > 1) return null;
    const rect = this.viewer.renderer.domElement.getBoundingClientRect();
    return { x: rect.left + ((point.x + 1) / 2) * rect.width, y: rect.top + ((1 - point.y) / 2) * rect.height };
  }

  /** The ground, in low detail, under a point of the page, also behind buildings. */
  groundAtPage(clientX: number, clientY: number): Surface | null {
    const { ray } = this.rayAt(clientX, clientY);
    const { width, length } = this.options.map;
    const distance = this.camera.groundDistance(ray.origin, ray.direction, 3 * Math.max(width, length));
    return distance === null ? null : { point: ray.at(distance, new this.THREE.Vector3()).toArray(), isGround: true };
  }

  /** The ground, in low detail, at a point of the map. */
  groundUnder([x, , z]: Vec3): Surface {
    return { point: [x, this.camera.groundAt(x, z), z], isGround: true };
  }

  private rayAt(clientX: number, clientY: number): ThreeModule.Raycaster {
    const { THREE } = this;
    const rect = this.viewer.renderer.domElement.getBoundingClientRect();
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(
      new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((clientY - rect.top) / rect.height) * 2,
      ),
      this.camera.object,
    );
    return raycaster;
  }

  private hitBuilding(raycaster: ThreeModule.Raycaster): ThreeModule.Intersection | undefined {
    // Only meshes close to the ray are tested by triangle, so this stays cheap.
    return raycaster.intersectObjects([...this.buildingMeshes, ...(this.moved?.shown?.preview.meshes ?? [])], false)[0];
  }

  /** The nearest building or ground on a ray. */
  private surface(ray: ThreeModule.Ray): { point: ThreeModule.Vector3; isGround: boolean } | null {
    const { THREE } = this;
    const building = this.hitBuilding(new THREE.Raycaster(ray.origin, ray.direction, this.camera.object.near));
    const { width, length } = this.options.map;
    const limit = building?.distance ?? 3 * Math.max(width, length);
    const ground = this.camera.groundDistance(ray.origin, ray.direction, limit);
    if (ground !== null) return { point: ray.at(ground, new THREE.Vector3()), isGround: true };
    return building ? { point: building.point, isGround: false } : null;
  }

  /** Outline a building or an animated model, or highlight the marker of an effect. */
  select(selection: Selection | null): void {
    this.selection = selection;
    this.viewer.requestRender();
  }

  /** Show handles that move and turn what is selected. */
  async showGizmo(shown: boolean): Promise<void> {
    if (this.disposed) return;
    this.gizmoShown = shown;
    this.hover(null);
    if (shown && !this.gizmo) {
      const { renderer } = this.viewer;
      const requestRender = () => { if (!this.disposed) this.viewer.requestRender(); };
      const gizmo = await Gizmo.create(this.THREE, this.camera.object, renderer.domElement, requestRender);
      if (this.disposed || this.gizmo) {
        gizmo.dispose();
        return;
      }
      this.gizmo = gizmo;
    }
    this.viewer.requestRender();
  }

  /** Highlight the handle or the marker under a pointer. Returns the effect with the marker. */
  hover(pointer: PointerEvent | null): number | null {
    const effect = pointer && this.pickEffect(pointer.clientX, pointer.clientY);
    const at = effect === null ? pointer : null;
    const handle = (at ? this.placeGizmo() : this.gizmo)?.hover(at) ?? false;
    if (this.markers && this.markers.hovered !== effect) {
      this.markers.hovered = effect;
      this.viewer.requestRender();
    }
    this.viewer.renderer.domElement.style.cursor = handle || effect !== null ? 'pointer' : '';
    return effect;
  }

  /** Start dragging the handle under a pointer, if there is one and no marker covers it. */
  grabGizmo({ clientX, clientY }: PointerEvent): GizmoDrag | 'middle' | null {
    if (this.pickEffect(clientX, clientY) !== null) return null;
    return this.placeGizmo()?.grab(clientX, clientY) ?? null;
  }

  /** The handles where they have to be now; null if there are none. */
  private placeGizmo(): Gizmo | null {
    const at = this.gizmoPoint();
    if (!at || !this.gizmo) return null;
    this.gizmo.place(at);
    return this.gizmo;
  }

  /** The point that what is selected turns around; null without handles. */
  private gizmoPoint(): ThreeModule.Vector3 | null {
    const { selection, THREE } = this;
    if (!this.gizmoShown || !selection) return null;
    if (selection.kind === 'building') {
      const { id } = selection;
      const pose = this.moved?.id === id ? this.moved.pose : this.built.get(id)?.pose;
      const middle = pose && this.middleAt(id, pose);
      return middle ? new THREE.Vector3(...middle) : null;
    }
    const object = this.placed(selection.kind).find(({ export_id }) => export_id === selection.id);
    return object ? new THREE.Vector3(...flipZ(object.pos)) : null;
  }

  private selectedMeshes(): OutlinedMesh[] {
    const { selection } = this;
    if (!selection) return [];
    const { kind, id } = selection;
    if (kind === 'effect') return [];
    if (kind === 'model') {
      return (this.models?.meshes(id) ?? []).map((mesh) => ({
        mesh, alphaTest: (mesh.material as ThreeModule.Material).alphaTest,
      }));
    }
    const shown = this.moved?.id === id ? this.moved.shown?.preview : undefined;
    return (shown ?? this.built.get(id))?.meshes.flatMap(
      // `sketchBuildings` cuts textures at the same opacity.
      (mesh) => buildingRanges(mesh, id).map((range) => ({ mesh, range, alphaTest: 0.5 })),
    ) ?? [];
  }

  dispose(): void {
    this.disposed = true;
    clearTimeout(this.reliefTimer);
    this.relief.dispose();
    this.gestures.dispose();
    this.terrain.dispose();
    this.stopMoving();
    this.buildings?.dispose();
    this.colliders?.dispose();
    this.trees?.dispose();
    this.grass?.dispose();
    this.effects?.dispose();
    this.models?.dispose();
    this.water.dispose();
    this.sky.dispose();
    this.outline.dispose();
    this.gizmo?.dispose();
    this.markers?.dispose();
    this.viewer.dispose();
  }

  private update(): void {
    this.camera.update(this.viewer.lastDt);
    this.gestures.update(this.viewer.lastDt);
    this.fades.update(this.viewer.lastDt);

    const [x, , z] = this.camera.view.target;
    this.updateAir();
    this.updateMoved();
    this.colliders?.update(this.selection?.kind === 'building' ? this.selection.id : null);

    if (this.relief.pending > 0) {
      const { x: left, z: top } = this.camera.destination;
      this.relief.moveTo(left, -top);
    }
    if (!this.streamed || Math.hypot(x - this.streamed.x, z - this.streamed.y) > STREAM_STEP) {
      this.streamed = new this.THREE.Vector2(x, z);
      this.terrainMaterial.uniforms.textured.value.set(x, z, TERRAIN_RADIUS);
      // The streamer takes the game's coordinates.
      this.terrain.moveTo(x, -z);
      this.buildings?.moveTo(x, -z);
      this.colliders?.moveTo(x, -z);
      this.trees?.moveTo(x, z);
    }
    this.grass?.update(this.camera.object.position, this.viewer.lastDt);
    this.space.look(this.camera.object);
    this.trees?.update(this.viewer.lastDt);
    this.effects?.update(this.viewer.lastDt);
    this.models?.update(this.viewer.lastDt);
    // The render after this callback updates the camera's matrices.
    queueMicrotask(() => {
      if (this.disposed) return;
      for (const materials of this.materials) materials.loadRest();
      this.options.onFrame();
    });
  }

  /** Light, fog and sky: as in the game near the ground, but high above it the drawn map has to be seen. */
  private updateAir(): void {
    const { smoothstep, lerp } = this.THREE.MathUtils;
    const { camera, daylight, viewer: { lastDt } } = this;
    daylight.update(camera.object.position.toArray(), lastDt);
    const { height, focusDistance } = camera;
    const paper = daylight.zone ? smoothstep(height, GAME_HEIGHT, PAPER_HEIGHT) : 1;
    const fog = this.scene.fog as ThreeModule.Fog;
    // The game's camera is always near the ground. From higher up its fog would hide what is below.
    fog.near = lerp(daylight.fog.start + 4 * height, 900 + focusDistance * 2, paper);
    fog.far = lerp(daylight.fog.end + 8 * height, 4500 + focusDistance * 4, paper);
    daylight.uniforms.zoneFog.value[0].w *= 1 - paper;
    const { r, g, b } = daylight.uniforms.haze.value;
    fog.color.setRGB(r, g, b, this.THREE.SRGBColorSpace).lerp(this.mist, paper);
    const { zone, uniforms: { night } } = daylight;
    this.sky.update(
      zone && { day: zone.day.sky_paths, night: zone.night.sky_paths, transition_ms: zone.transition_ms },
      night.value, paper, lastDt,
    );
    if (!this.nightLoading || this.ground.pending + this.sky.pending === 0) daylight.night = this.night;
  }

  private addWater(): void {
    const { backdrop, mask, surface } = this.water;
    backdrop.renderOrder = -1;
    mask.renderOrder = 1;
    surface.renderOrder = 2;
    // Detailed blocks and buildings are always drawn over the backdrop, wherever they are.
    backdrop.onAfterRender = (renderer) => {
      // Water does not write depth, and what is not written is not cleared either.
      renderer.state.buffers.depth.setMask(true);
      renderer.clearDepth();
    };
    this.scene.add(backdrop, mask, surface);
  }

  private async loadWater(): Promise<void> {
    const { map, source, onError } = this.options;
    try {
      map.water = await source.water();
      if (this.disposed) return;
      this.water.show(map.water);
      if (this.started) this.refreshRelief();
    } catch (e) {
      if (!this.disposed) onError(e);
    } finally {
      this.waterLoading = false;
      if (!this.disposed) this.viewer.requestRender();
    }
  }

  private showRelief(row: number, col: number, heights: Float32Array): void {
    const { camera } = this;
    this.backdrop.show(row, col, heights);
    // The ground may have appeared above the camera.
    camera.setPose(camera.object.position);
    if (!this.started && [this.start.eye, this.start.target].every(([x, , z]) => camera.knowsGround(x, z))) {
      this.started = true;
      this.refreshRelief();
      camera.setView(this.start);
      this.options.onStart();
    }
    this.reliefTimer ??= setTimeout(() => {
      this.reliefTimer = undefined;
      this.refreshRelief();
    }, RELIEF_REFRESH_MS);
    this.viewer.requestRender();
  }

  /** Follow what is loaded with the colors and the plan. */
  private refreshRelief(): void {
    const [low, high] = heightRange(this.options.map.heights);
    this.terrainMaterial.uniforms.heightRange.value.set(low, high);
    this.camera.unknownGround = low;
    this.options.onRelief();
    this.viewer.requestRender();
  }

  private createTerrainBlock(row: number, col: number, block: TerrainBlockData): ThreeModule.Mesh {
    const { map } = this.options;
    const side = block.grid + 1;
    const geometry = createGrid(
      this.THREE, side, side, map.blockSize / block.grid,
      -map.width / 2 + col * map.blockSize, -map.length / 2 + row * map.blockSize, block.heights, block.normals,
    );
    const mesh = new this.THREE.Mesh(geometry, this.ground.acquire(row, col));
    mesh.visible = block.visible;
    return mesh;
  }

  private createBuildingBlock(
    merged: MergedBuildings, materials: BuildingMaterials, infos: readonly BuildingInfo[],
  ): BuildingBlock {
    const { THREE } = this;
    const edited = new Map(infos.map((info) => [info.id, info.edited]));
    const meshes = merged.parts.map((part) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(part.positions, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(part.normals, 3));
      geometry.setAttribute('uv', new THREE.BufferAttribute(part.uvs, 2));
      geometry.setAttribute('color', new THREE.BufferAttribute(part.colors, 3, true));
      geometry.setAttribute('nightColor', new THREE.BufferAttribute(part.nightColors, 3, true));
      geometry.setIndex(new THREE.BufferAttribute(part.indices, 1));
      const mesh = new THREE.Mesh(geometry, materials.acquire(part.texture) as ThreeModule.Material);
      mesh.userData.owners = part.owners;
      mesh.userData.texture = part.texture;
      return mesh;
    });
    return {
      meshes,
      textures: merged.parts.map((part) => part.texture),
      buildings: new Map(merged.boxes.map(({ id, min, max, pose, middle }) => [id, {
        box: new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max)),
        pose, middle, edited: edited.get(id), meshes,
      }])),
    };
  }
}
