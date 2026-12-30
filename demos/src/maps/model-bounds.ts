import type * as ThreeModule from 'three';

/** Poses to look at in every clip. */
const POSES = 16;

/**
 * Where the vertices of `model` get while the clips play, in its own coordinates. It is an
 * estimate: a quick move between the poses may leave it.
 */
export function modelBounds(
  THREE: typeof ThreeModule, model: ThreeModule.Object3D, clips: ThreeModule.AnimationClip[],
): ThreeModule.Sphere {
  const box = new THREE.Box3();
  /** How far from a bone the vertices that follow it are, at rest. */
  const reaches = new Map<ThreeModule.Bone, number>();
  model.updateMatrixWorld(true);
  model.traverse((object) => {
    const mesh = object as ThreeModule.SkinnedMesh;
    if (!mesh.isMesh) return;
    if (!mesh.isSkinnedMesh) {
      box.expandByObject(mesh);
      return;
    }
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    const { bones, boneInverses } = mesh.skeleton;
    const vertex = new THREE.Vector3();
    for (let v = 0; v < position.count; v++) {
      for (let k = 0; k < 4; k++) {
        if (skinWeight.getComponent(v, k) === 0) continue;
        const i = skinIndex.getComponent(v, k);
        const reach = vertex.fromBufferAttribute(position, v).applyMatrix4(boneInverses[i]).length();
        if (reach > (reaches.get(bones[i]) ?? 0)) reaches.set(bones[i], reach);
      }
    }
  });

  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  const include = () => {
    model.updateMatrixWorld(true);
    for (const [bone, reach] of reaches) {
      size.setScalar(2 * reach * bone.matrixWorld.getMaxScaleOnAxis());
      box.union(new THREE.Box3().setFromCenterAndSize(center.setFromMatrixPosition(bone.matrixWorld), size));
    }
  };
  if (clips.length === 0) include();
  const mixer = new THREE.AnimationMixer(model);
  for (const clip of clips) {
    const action = mixer.clipAction(clip).play();
    for (let i = 0; i < POSES; i++) {
      action.time = (clip.duration * i) / (POSES - 1);
      mixer.update(0);
      include();
    }
    action.stop();
  }
  return box.getBoundingSphere(new THREE.Sphere());
}
