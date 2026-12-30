import type * as ThreeModule from 'three';
import type { InstancedBufferAttribute, InstancedMesh, ShaderMaterial } from 'three';

const uniformsOf = (mesh: InstancedMesh) => (mesh.material as ShaderMaterial).uniforms;

/**
 * Draws the particles of many copies of one element by a single call. The copies run as
 * usual, but aren't drawn by themselves.
 */
export class ParticleBatch {
  readonly mesh: InstancedMesh;

  /** `source` is the particle mesh of any copy (see mesh.ts). */
  constructor(
    private readonly THREE: typeof ThreeModule,
    source: InstancedMesh,
    readonly capacity: number,
  ) {
    const geometry = source.geometry.clone();
    for (const name of ['instanceAlpha', 'instanceAtlas']) {
      geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1));
    }
    this.mesh = new THREE.InstancedMesh(geometry, source.material, capacity);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    this.mesh.renderOrder = source.renderOrder;
    this.mesh.frustumCulled = false; // the copies are all around
  }

  /**
   * Take the particles that the copies have now. World matrices of the copies have to be up
   * to date, and there has to be enough capacity.
   */
  write(sources: readonly InstancedMesh[]): void {
    const { mesh } = this;
    mesh.count = sources.reduce((sum, { count }) => sum + count, 0);
    mesh.visible = mesh.count > 0;
    if (!mesh.visible) return;
    // All copies have the same shader; an animated texture shows what it does in the first one.
    mesh.material = sources[0].material;
    const center = this.center(sources);
    mesh.position.copy(center);
    mesh.updateMatrixWorld();

    const { instanceAlpha, instanceAtlas } = mesh.geometry.attributes;
    const attributes = [mesh.instanceMatrix, mesh.instanceColor!, instanceAlpha, instanceAtlas] as InstancedBufferAttribute[];
    const [matrices, colors, alphas, frames] = attributes.map(({ array }) => array);
    const matrix = new this.THREE.Matrix4();
    const scale = new this.THREE.Vector3();
    const position = new this.THREE.Vector3();
    let next = 0;
    for (const source of sources) {
      const { instanceAlpha: ownAlphas, instanceAtlas: ownFrames } = source.geometry.attributes;
      const alpha = uniformsOf(source).uAlpha.value as number;
      const parent = source.matrixWorld;
      const billboard = 'QUAD_BILLBOARD' in (source.material as ShaderMaterial).defines;
      const noScale = uniformsOf(source).uNoScale.value as ThreeModule.Vector2;
      const parentScale = scale.setFromMatrixScale(parent).x;
      scale.set(noScale.x ? 1 : parentScale, noScale.y ? 1 : parentScale, 1);
      for (let i = 0; i < source.count; i++, next++) {
        source.getMatrixAt(i, matrix);
        // Billboards lie in the plane of the screen however their emitter is turned.
        if (billboard) {
          position.setFromMatrixPosition(matrix).applyMatrix4(parent);
          matrix.scale(scale).setPosition(position);
        } else matrix.premultiply(parent);
        matrix.elements[12] -= center.x;
        matrix.elements[13] -= center.y;
        matrix.elements[14] -= center.z;
        matrix.toArray(matrices, next * 16);
        for (let c = 0; c < 3; c++) colors[next * 3 + c] = source.instanceColor!.array[i * 3 + c];
        alphas[next] = Math.min(1, ownAlphas.array[i] * alpha);
        frames[next] = ownFrames.array[i];
      }
    }
    uniformsOf(mesh).uAlpha.value = 1;
    for (const attribute of attributes) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, mesh.count * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
    this.mesh.removeFromParent();
  }

  /** Transparent objects are sorted by position, so it should be amid the copies. */
  private center(sources: readonly InstancedMesh[]): ThreeModule.Vector3 {
    const center = new this.THREE.Vector3();
    const own = new this.THREE.Vector3();
    for (const { matrixWorld } of sources) center.add(own.setFromMatrixPosition(matrixWorld));
    return center.divideScalar(sources.length);
  }
}
