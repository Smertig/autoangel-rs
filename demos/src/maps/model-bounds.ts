import type * as ThreeModule from 'three';

/** Poses to look at in every clip. */
const POSES = 16;

/**
 * Bounds of `model` in its own coordinates. `reach` is where its vertices get while the clips
 * play. It is an estimate with a margin, though a quick move between the poses may leave it.
 * `box` fits the first poses of the clips closely.
 */
export function modelBounds(
  THREE: typeof ThreeModule, model: ThreeModule.Object3D, clips: ThreeModule.AnimationClip[],
): { reach: ThreeModule.Sphere; box: ThreeModule.Box3 } {
  const wide = new THREE.Box3();
  const box = new THREE.Box3();
  /** How far from a bone the vertices that follow it are, at rest. */
  const reaches = new Map<ThreeModule.Bone, number>();
  model.updateMatrixWorld(true);
  model.traverse((object) => {
    const mesh = object as ThreeModule.SkinnedMesh;
    if (!mesh.isMesh) return;
    if (!mesh.isSkinnedMesh) {
      wide.expandByObject(mesh);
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
      wide.union(new THREE.Box3().setFromCenterAndSize(center.setFromMatrixPosition(bone.matrixWorld), size));
    }
  };
  if (clips.length === 0) {
    include();
    box.expandByObject(model, true);
  }
  const mixer = new THREE.AnimationMixer(model);
  for (const clip of clips) {
    const action = mixer.clipAction(clip).play();
    for (let i = 0; i < POSES; i++) {
      action.time = (clip.duration * i) / (POSES - 1);
      mixer.update(0);
      include();
      if (i === 0) box.expandByObject(model, true);
    }
    action.stop();
  }
  return { reach: wide.getBoundingSphere(new THREE.Sphere()), box };
}
