import type { BmdTransform } from 'autoangel';
import type * as ThreeModule from 'three';
import type { BuildingPose, Vec3 } from './worker-protocol';

/**
 * A scene in the game's coordinates, as its files are, while the map's scene has Z negated.
 * The camera sees it mirrored. Its objects have to update their world matrices themselves.
 */
export class GameSpace {
  readonly scene: ThreeModule.Scene;
  /** The camera of the map in the game's coordinates. */
  readonly eye: ThreeModule.PerspectiveCamera;
  readonly frustum: ThreeModule.Frustum;

  constructor(private readonly THREE: typeof ThreeModule) {
    this.scene = new THREE.Scene();
    this.scene.matrixWorldAutoUpdate = false;
    this.frustum = new THREE.Frustum();
    this.eye = new THREE.PerspectiveCamera();
    // three drops the mirroring when it derives the view from this matrix, so `look` sets both.
    this.eye.updateWorldMatrix = this.eye.updateMatrixWorld = () => {};
  }

  /** Follow the camera of the map. */
  look(camera: ThreeModule.PerspectiveCamera): void {
    const { eye, THREE } = this;
    // This also swaps the front and back of surfaces, but those of effects all have two sides.
    const mirror = new THREE.Matrix4().makeScale(1, 1, -1);
    camera.updateMatrixWorld();
    eye.matrixWorld.multiplyMatrices(mirror, camera.matrixWorld);
    eye.matrixWorldInverse.multiplyMatrices(camera.matrixWorldInverse, mirror);
    eye.projectionMatrix.copy(camera.projectionMatrix);
    eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    eye.position.setFromMatrixPosition(eye.matrixWorld);
    this.frustum.setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse),
    );
  }

  /** Draw over the finished frame, whose depth is still there. */
  render(renderer: ThreeModule.WebGLRenderer): void {
    if (this.scene.children.length === 0) return;
    const { autoClear } = renderer;
    renderer.autoClear = false;
    renderer.render(this.scene, this.eye);
    renderer.autoClear = autoClear;
  }
}

/** What puts a `.bmd` so. */
export function bmdTransform({ pos, dir, up, size }: BuildingPose): Required<BmdTransform> {
  return { pos, orientation: { dir, up }, scale: size ?? 1 };
}

/** Of an object at `pos` whose Z axis points along `dir`. */
export function placeMatrix(
  THREE: typeof ThreeModule, { pos, dir, up }: { pos: Vec3; dir: Vec3; up: Vec3 },
): ThreeModule.Matrix4 {
  const [y, z] = [new THREE.Vector3(...up), new THREE.Vector3(...dir)];
  return new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z).setPosition(...pos);
}
