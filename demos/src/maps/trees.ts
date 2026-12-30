import type * as ThreeModule from 'three';
import type { BuildingMaterials } from './building-materials';
import type { TreeData, TreeKind, Vec3 } from './worker-protocol';

export interface TreesOptions {
  kinds: TreeKind[];
  /** Show trees closer than this to the view center, in meters. */
  radius: number;
  scene: ThreeModule.Scene;
  load: (kind: TreeKind) => Promise<TreeData>;
  bark: BuildingMaterials;
  crowns: BuildingMaterials;
  /** A kind of trees has loaded, failed or left the view. */
  onChange: () => void;
}

interface Shown {
  near: Vec3[];
  meshes: ThreeModule.InstancedMesh[];
  loading: boolean;
  /** Frees what the meshes use. */
  release: () => void;
}

/** The bark's picture lies next to the model, whatever its extension there. */
function barkPath({ model }: TreeKind, name: string): string {
  return `${model.slice(0, model.lastIndexOf('/') + 1)}${name.toLowerCase().replace(/\.[^.]*$/, '')}.dds`;
}

/**
 * Trees around a moving point. All trees of a kind are the same, so each kind is loaded
 * once and drawn by two calls.
 */
export class Trees {
  private readonly shown = new Map<TreeKind, Shown>();

  constructor(private readonly THREE: typeof ThreeModule, private readonly options: TreesOptions) {}

  /** Number of kinds being loaded. */
  get pending(): number {
    return [...this.shown.values()].filter(({ loading }) => loading).length;
  }

  /** Coordinates are in scene space. */
  moveTo(x: number, z: number): void {
    const { kinds, radius } = this.options;
    for (const kind of kinds) {
      const near = kind.positions.filter((pos) => Math.hypot(pos[0] - x, pos[2] - z) < radius);
      let shown = this.shown.get(kind);
      if (near.length === 0) {
        if (shown) this.remove(kind, shown);
        continue;
      }
      if (!shown) {
        shown = { near, meshes: [], loading: true, release: () => {} };
        this.shown.set(kind, shown);
        void this.load(kind, shown);
      }
      shown.near = near;
      this.place(shown);
    }
  }

  dispose(): void {
    for (const [kind, shown] of this.shown) this.remove(kind, shown);
  }

  private async load(kind: TreeKind, shown: Shown): Promise<void> {
    const { load, scene, bark, crowns, onChange } = this.options;
    try {
      const data = await load(kind);
      if (this.shown.get(kind) !== shown) return;
      const barkTexture = barkPath(kind, data.barkTexture);
      const crown = this.createGeometry(data.crown);
      crown.setAttribute('corner', new this.THREE.BufferAttribute(data.crown.corners, 2));
      shown.meshes = [
        this.createMesh(this.createGeometry(data.bark), bark.acquire(barkTexture), kind),
        this.createMesh(crown, crowns.acquire(kind.texture), kind),
      ];
      shown.release = () => {
        bark.release(barkTexture);
        crowns.release(kind.texture);
      };
      this.place(shown);
      scene.add(...shown.meshes);
    } catch (e) {
      // The kind stays registered while in view, so it is not requested in a loop.
      console.warn('[maps] Tree failed:', kind.model, e);
    } finally {
      shown.loading = false;
      onChange();
    }
  }

  private place({ near, meshes }: Shown): void {
    const matrix = new this.THREE.Matrix4();
    for (const mesh of meshes) {
      near.forEach((pos, i) => mesh.setMatrixAt(i, matrix.makeTranslation(...pos)));
      mesh.count = near.length;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private remove(kind: TreeKind, shown: Shown): void {
    this.shown.delete(kind);
    for (const mesh of shown.meshes) {
      this.options.scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.dispose();
    }
    shown.release();
  }

  private createMesh(
    geometry: ThreeModule.BufferGeometry, material: ThreeModule.Material, kind: TreeKind,
  ): ThreeModule.InstancedMesh {
    const mesh = new this.THREE.InstancedMesh(geometry, material, kind.positions.length);
    // The trees are all around, and their bounds would have to follow every change.
    mesh.frustumCulled = false;
    return mesh;
  }

  private createGeometry({ positions, normals, uvs, indices }: TreeData['bark']): ThreeModule.BufferGeometry {
    const { THREE } = this;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    return geometry;
  }
}
