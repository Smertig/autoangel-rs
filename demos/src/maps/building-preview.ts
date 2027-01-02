import type * as ThreeModule from 'three';
import type { BuildingMaterials } from './building-materials';
import { placeMatrix } from './game-space';
import type { BuildingPose, MergedPart } from './worker-protocol';

/** Of a building as it is in its file, in the game's coordinates. */
export function buildingMatrix(THREE: typeof ThreeModule, pose: BuildingPose): ThreeModule.Matrix4 {
  return placeMatrix(THREE, pose).scale(new THREE.Vector3().setScalar(pose.size ?? 1));
}

/** What moves a building from one pose to another, in scene space. */
export function poseChange(THREE: typeof ThreeModule, from: BuildingPose, to: BuildingPose): ThreeModule.Matrix4 {
  const mirror = new THREE.Matrix4().makeScale(1, 1, -1);
  return mirror.clone().multiply(buildingMatrix(THREE, to)).multiply(buildingMatrix(THREE, from).invert()).multiply(mirror);
}

/** The parts of a mesh's index that draw a building. */
export function buildingRanges({ geometry, userData }: ThreeModule.Mesh, id: number): Array<{ start: number; count: number }> {
  const owners = userData.owners as MergedPart['owners'];
  return owners.flatMap((owner, i) => {
    if (owner.id !== id) return [];
    const start = owner.firstTriangle * 3;
    const end = i + 1 < owners.length ? owners[i + 1].firstTriangle * 3 : geometry.index!.count;
    return [{ start, count: end - start }];
  });
}

/** Takes a building out of the merged meshes of its block, so that it can be moved on its own. */
export class BuildingPreview {
  readonly meshes: ThreeModule.Mesh[] = [];
  private readonly hidden: Array<{ index: ThreeModule.BufferAttribute; start: number; triangles: ThreeModule.TypedArray }> = [];

  constructor(
    private readonly THREE: typeof ThreeModule,
    private readonly scene: ThreeModule.Scene,
    private readonly materials: Pick<BuildingMaterials, 'acquire' | 'release'>,
    id: number,
    block: readonly ThreeModule.Mesh[],
  ) {
    for (const source of block) {
      const { geometry, userData } = source;
      const index = geometry.index!;
      for (const { start, count } of buildingRanges(source, id)) {
        const triangles = index.array.slice(start, start + count);
        this.hidden.push({ index, start, triangles });
        // Triangles of one point are not drawn.
        index.array.fill(triangles[0], start, start + triangles.length);
        index.needsUpdate = true;
        // The block may be unloaded earlier than this is.
        const mesh = new THREE.Mesh(this.extract(geometry, triangles), materials.acquire(userData.texture));
        mesh.matrixAutoUpdate = false;
        mesh.userData = { owners: [{ id, firstTriangle: 0 }], texture: userData.texture };
        this.meshes.push(mesh);
      }
    }
    if (this.meshes.length > 0) scene.add(...this.meshes);
  }

  place(change: ThreeModule.Matrix4): void {
    for (const mesh of this.meshes) {
      mesh.matrix.copy(change);
      mesh.matrixWorldNeedsUpdate = true;
    }
  }

  /** `restore` draws the building in its block again. */
  dispose(restore: boolean): void {
    for (const mesh of this.meshes) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      this.materials.release(mesh.userData.texture);
    }
    if (!restore) return;
    for (const { index, start, triangles } of this.hidden) {
      index.array.set(triangles, start);
      index.needsUpdate = true;
    }
  }

  /** Vertices of a building are next to each other. */
  private extract(source: ThreeModule.BufferGeometry, triangles: ThreeModule.TypedArray): ThreeModule.BufferGeometry {
    const { THREE } = this;
    let [first, last] = [Infinity, 0];
    for (const vertex of triangles) {
      first = Math.min(first, vertex);
      last = Math.max(last, vertex);
    }
    const geometry = new THREE.BufferGeometry();
    for (const [name, { array, itemSize, normalized }] of Object.entries(source.attributes)) {
      geometry.setAttribute(name, new THREE.BufferAttribute(array.slice(first * itemSize, (last + 1) * itemSize), itemSize, normalized));
    }
    geometry.setIndex(new THREE.BufferAttribute(triangles.map((v) => v - first), 1));
    return geometry;
  }
}
