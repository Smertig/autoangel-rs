import type * as ThreeModule from 'three';
import type { PackageView } from '@shared/package';
import type { AutoangelModule } from '../types/autoangel';
import { type BlockGrid, BlockStreamer } from './block-streamer';
import type { Fades } from './fades';
import { createGrassMaterial, VISIBLE_RANGE } from './grass-material';
import { TUFT_FLOATS } from './grass-scatter';
import type { GroundMaterials } from './ground-materials';
import { RefCache } from './ref-cache';
import type { TextureLoader } from './texture-loader';
import { GrassWind } from './wind';
import type { GrassKind, GrassPatch } from './worker-protocol';

/** Add meshes for this long in a frame, so that the picture doesn't stop. */
const ADD_MS = 4;

export interface GrassOptions {
  grid: BlockGrid;
  kinds: GrassKind[];
  scene: ThreeModule.Scene;
  load: (row: number, col: number) => Promise<GrassPatch[]>;
  /** Has the light on the ground, which grass has too. */
  ground: GroundMaterials;
  wasm: AutoangelModule;
  pkg: PackageView;
  textures: TextureLoader;
  fades: Fades;
  /** Grass has loaded, failed or left the view. */
  onChange: () => void;
}

/** One tuft, shared by all that look like it. */
interface Tuft {
  /** Null while it is being loaded or when it failed. */
  loaded: {
    geometry: ThreeModule.BufferGeometry;
    map: ThreeModule.Texture;
    height: number;
    /** Distance from the origin to the farthest vertex. */
    radius: number;
  } | null;
}

/** Grass of a kind on one block. */
interface Patch extends GrassPatch {
  /** Around the places of tufts, and around whole tufts once there is a mesh. */
  bounds: ThreeModule.Box3;
  /** Set once the camera has come near. */
  tuft: Tuft | null;
  mesh: ThreeModule.Mesh | null;
}

interface Block {
  row: number;
  col: number;
  ground: ThreeModule.ShaderMaterial;
  patches: Patch[];
}

/**
 * Grass around the camera, swaying in the wind.
 * Tufts of a kind are drawn by one call for each block.
 */
export class Grass {
  private readonly blocks = new Set<Block>();
  private readonly streamer: BlockStreamer<Block>;
  private readonly tufts = new RefCache<Tuft>(
    (path) => {
      const tuft: Tuft = { loaded: null };
      void this.loadTuft(path, tuft);
      return tuft;
    },
    ({ loaded }) => {
      loaded?.geometry.dispose();
      loaded?.map.dispose();
    },
  );
  private readonly wind = new GrassWind();
  private inView = false;
  private loading = 0;

  constructor(private readonly THREE: typeof ThreeModule, private readonly options: GrassOptions) {
    const { grid, kinds, load, ground, onChange } = options;
    const range = Math.max(0, ...kinds.map((kind) => kind.range));
    this.streamer = new BlockStreamer<Block>({
      grid,
      radius: range * VISIBLE_RANGE + grid.blockSize * Math.SQRT1_2,
      concurrency: 2,
      load: async (row, col) => {
        const patches = (await load(row, col)).map((patch) => this.createPatch(patch));
        return { row, col, patches, ground: ground.acquire(row, col) as ThreeModule.ShaderMaterial };
      },
      show: (block) => { this.blocks.add(block); onChange(); },
      dispose: (block) => {
        this.blocks.delete(block);
        for (const patch of block.patches) this.removePatch(patch);
        ground.release(block.row, block.col);
        onChange();
      },
      onError: (e) => { console.warn('[maps] Grass of a block failed:', e); onChange(); },
    });
  }

  /** Number of blocks and of kinds being loaded. */
  get pending(): number {
    return this.streamer.pending + this.loading;
  }

  /** Whether the last frame had grass that sways. */
  get active(): boolean {
    return this.inView;
  }

  /** Follow the camera and advance the wind; called before each frame. */
  update(eye: ThreeModule.Vector3, seconds: number): void {
    if (this.options.kinds.length === 0) return;
    if (this.inView) this.wind.advance(seconds);
    this.inView = false; // Until something is drawn.
    this.streamer.moveTo(eye.x, -eye.z);
    const { kinds, onChange } = this.options;
    const start = performance.now();
    for (const { patches, ground } of this.blocks) {
      for (const patch of patches) {
        const { model, range } = kinds[patch.kind];
        const near = patch.bounds.distanceToPoint(eye) < range * VISIBLE_RANGE;
        if (patch.mesh) patch.mesh.visible = near;
        if (!near) continue;
        patch.tuft ??= this.tufts.acquire(model);
        // The light arrives with textures of the ground.
        if (patch.mesh || !patch.tuft.loaded || !ground.uniforms.lightMap) continue;
        this.addMesh(patch, patch.tuft.loaded, ground);
        if (performance.now() - start > ADD_MS) {
          onChange(); // The next frame goes on.
          return;
        }
      }
    }
  }

  dispose(): void {
    this.streamer.dispose();
  }

  private createPatch(patch: GrassPatch): Patch {
    const { THREE } = this;
    const bounds = new THREE.Box3();
    const point = new THREE.Vector3();
    for (let i = 0; i < patch.tufts.length; i += TUFT_FLOATS) {
      bounds.expandByPoint(point.fromArray(patch.tufts, i));
    }
    return { ...patch, bounds, tuft: null, mesh: null };
  }

  private addMesh(
    patch: Patch, { geometry: tuft, map, height, radius }: NonNullable<Tuft['loaded']>, ground: ThreeModule.ShaderMaterial,
  ): void {
    const { THREE, options: { kinds, scene, fades } } = this;
    const { kind, tufts, bounds } = patch;
    const { range, softness } = kinds[kind];
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = tuft.index;
    Object.assign(geometry.attributes, tuft.attributes);
    const places = new THREE.InstancedInterleavedBuffer(tufts, TUFT_FLOATS);
    geometry.setAttribute('place', new THREE.InterleavedBufferAttribute(places, 3, 0));
    geometry.setAttribute('turn', new THREE.InterleavedBufferAttribute(places, 2, 3));
    geometry.setAttribute('delay', new THREE.InterleavedBufferAttribute(places, 1, 5));
    geometry.instanceCount = tufts.length / TUFT_FLOATS;
    let scale = 0;
    for (let i = 0; i < tufts.length; i += TUFT_FLOATS) scale = Math.max(scale, Math.hypot(tufts[i + 3], tufts[i + 4]));
    geometry.boundingSphere = bounds.expandByScalar(radius * scale + softness).getBoundingSphere(new THREE.Sphere());

    const shown = { value: 0 };
    const own = {
      map: { value: map }, range: { value: range }, shown,
      sway: this.wind.sway, bend: { value: softness / height ** 2 },
    };
    patch.mesh = new THREE.Mesh(geometry, createGrassMaterial(THREE, own, ground.uniforms));
    patch.mesh.matrixAutoUpdate = false;
    if (softness > 0) patch.mesh.onBeforeRender = () => { this.inView = true; };
    scene.add(patch.mesh);
    fades.start(shown);
  }

  private removePatch({ kind, tuft, mesh }: Patch): void {
    if (mesh) {
      this.options.scene.remove(mesh);
      // The rest belongs to the tuft, and other patches use it.
      mesh.geometry.index = null;
      mesh.geometry.deleteAttribute('position').deleteAttribute('uv').dispose();
      (mesh.material as ThreeModule.Material).dispose();
    }
    if (tuft) this.tufts.release(this.options.kinds[kind].model);
  }

  private async loadTuft(path: string, tuft: Tuft): Promise<void> {
    const { THREE, options: { wasm, pkg, textures, onChange } } = this;
    this.loading++;
    try {
      const data = await pkg.read(path);
      if (!data) throw new Error('The archives have no such file');
      const { meshes } = wasm.parseMox(data);
      // The game takes only such models.
      if (meshes.length !== 1) throw new Error(`${meshes.length} meshes instead of one`);
      const [{ texture, positions, uvs, indices }] = meshes;
      const map = await textures.load(`${path.slice(0, path.lastIndexOf('/') + 1)}textures/${texture.toLowerCase()}`);
      if (!map) throw new Error(`Texture ${texture} is missing`);
      if (!this.tufts.has(path, tuft)) {
        map.dispose();
        return;
      }
      map.colorSpace = THREE.NoColorSpace;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions.flat()), 3));
      geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs.flat()), 2));
      geometry.setIndex(indices);
      const heights = positions.map((p) => p[1]);
      tuft.loaded = {
        geometry, map,
        height: Math.max(...heights) - Math.min(...heights),
        radius: Math.max(...positions.map((p) => Math.hypot(...p))),
      };
    } catch (e) {
      // The kind stays registered while in view, so it is not requested in a loop.
      console.warn('[maps] Grass failed:', path, e);
    } finally {
      this.loading--;
      onChange();
    }
  }
}
