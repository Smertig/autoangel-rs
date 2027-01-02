import type * as ThreeModule from 'three';
import { BlockStreamer, type BlockGrid } from './block-streamer';
import { poseChange } from './building-preview';
import type { BuildingHulls, BuildingPose } from './worker-protocol';

const COLOR = 0x00a5c8;
const OPACITY = { usual: { faces: 0.22, edges: 0.55 }, selected: { faces: 0.5, edges: 1 } };

export interface CollidersOptions {
  grid: BlockGrid;
  radius: number;
  scene: ThreeModule.Scene;
  load: (row: number, col: number) => Promise<BuildingHulls[]>;
  /** How a building stands now, `undefined` if it is as in its file, null if it is deleted. */
  getPose: (id: number) => BuildingPose | null | undefined;
  onChange: () => void;
}

interface Collider {
  id: number;
  /** As it was loaded. */
  pose: BuildingPose;
  /** As it is drawn. */
  placed: BuildingPose;
  faces: ThreeModule.Mesh;
  edges: ThreeModule.LineSegments;
}

/** Draws what characters collide with around a point of the map. */
export class Colliders {
  private readonly shown = new Set<Collider>();
  private readonly streamer: BlockStreamer<Collider[]>;
  private readonly materials: Record<keyof typeof OPACITY, { faces: ThreeModule.Material; edges: ThreeModule.Material }>;

  constructor(private readonly THREE: typeof ThreeModule, private readonly options: CollidersOptions) {
    const { grid, radius, scene, load, onChange } = options;
    const createMaterials = (opacity: { faces: number; edges: number }) => ({
      faces: new THREE.MeshBasicMaterial({
        color: COLOR, transparent: true, opacity: opacity.faces, depthWrite: false,
        // Most hulls touch the walls.
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      }),
      edges: new THREE.LineBasicMaterial({ color: COLOR, transparent: true, opacity: opacity.edges, depthWrite: false }),
    });
    this.materials = { usual: createMaterials(OPACITY.usual), selected: createMaterials(OPACITY.selected) };
    this.streamer = new BlockStreamer({
      grid,
      radius,
      concurrency: 4,
      load: async (row, col) => (await load(row, col)).filter(({ triangles }) => triangles.length > 0).map((hulls) => this.create(hulls)),
      show: (block) => {
        for (const collider of block) {
          this.shown.add(collider);
          scene.add(collider.faces, collider.edges);
        }
        onChange();
      },
      dispose: (block) => {
        for (const collider of block) {
          this.shown.delete(collider);
          scene.remove(collider.faces, collider.edges);
          collider.faces.geometry.dispose();
          collider.edges.geometry.dispose();
        }
        onChange();
      },
      onError: (e) => { console.warn('[maps] Colliders of a block failed:', e); onChange(); },
    });
  }

  get pending(): number {
    return this.streamer.pending;
  }

  /** In the game's coordinates. */
  moveTo(x: number, z: number): void {
    this.streamer.moveTo(x, z);
  }

  refresh(row: number, col: number): void {
    this.streamer.refresh(row, col);
  }

  /** Follow the buildings before each frame. */
  update(selectedId: number | null): void {
    for (const collider of this.shown) {
      const { id, faces, edges, pose } = collider;
      const now = this.options.getPose(id);
      const materials = this.materials[id === selectedId ? 'selected' : 'usual'];
      faces.visible = edges.visible = now !== null;
      faces.material = materials.faces;
      edges.material = materials.edges;
      const placed = now ?? pose;
      if (placed === collider.placed) continue;
      collider.placed = placed;
      const change = poseChange(this.THREE, pose, placed);
      for (const object of [faces, edges]) {
        object.matrix.copy(change);
        object.matrixWorldNeedsUpdate = true;
      }
    }
  }

  dispose(): void {
    this.streamer.dispose();
    for (const { faces, edges } of Object.values(this.materials)) {
      faces.dispose();
      edges.dispose();
    }
  }

  private create({ id, pose, triangles, edges }: BuildingHulls): Collider {
    const { THREE, materials: { usual } } = this;
    const geometry = (points: Float32Array) =>
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(points, 3));
    const faces = new THREE.Mesh(geometry(triangles), usual.faces);
    const lines = new THREE.LineSegments(geometry(edges), usual.edges);
    faces.matrixAutoUpdate = lines.matrixAutoUpdate = false;
    return { id, pose, placed: pose, faces, edges: lines };
  }
}
