import type * as ThreeModule from 'three';
import type { Bone, EcmModel } from 'autoangel';
import { getThree } from './three';
import type { buildSkeleton } from './skeleton';

type Skeleton = ReturnType<typeof buildSkeleton>;

/** Bone scales of an ECM file. `isNew` tells its two formats apart. */
export interface BoneScaleInfo {
  entries: { boneIndex: number; scale: [number, number, number]; scaleType: number | undefined }[];
  isNew: boolean;
  baseBone: string | undefined;
}

/** `undefined` for a model that scales no bones. */
export function readEcmBoneScales(ecm: EcmModel): BoneScaleInfo | undefined {
  const entries: BoneScaleInfo['entries'] = [];
  for (let i = 0; i < ecm.boneScaleCount; i++) {
    const bs = ecm.getBoneScale(i);
    if (bs) entries.push({ boneIndex: bs.bone_index, scale: bs.scale, scaleType: bs.scale_type });
  }
  if (entries.length === 0) return undefined;
  return { entries, isNew: ecm.newBoneScale, baseBone: ecm.scaleBaseBone };
}

/** Bone scale types of the old format, `A3DBone::SCALE_*`. */
const SCALE_WHOLE = 1;
const SCALE_LOCAL = 2;
const SCALE_LOCAL_NOOFFSET = 3;

/** What the scales come down to, by bone index. */
interface BoneFactors {
  /** Scales the bone with everything below it. */
  whole: ThreeModule.Vector3[];
  /** Scales the offset of the bone from its parent. */
  offset: ThreeModule.Vector3[];
  /** Scales the skin of this bone alone. */
  skin: ThreeModule.Matrix4[];
}

/** Old format: `A3DBone::Update` without the new-scale flag. */
function applyOldScales(f: BoneFactors, bones: readonly Bone[], info: BoneScaleInfo): void {
  for (const { boneIndex, scale, scaleType } of info.entries) {
    if (!bones[boneIndex]) continue;
    if (scaleType === SCALE_WHOLE) f.whole[boneIndex].fromArray(scale);
    if (scaleType === SCALE_LOCAL || scaleType === SCALE_LOCAL_NOOFFSET) f.skin[boneIndex].makeScale(...scale);
    if (scaleType === SCALE_LOCAL) {
      bones.forEach((b, i) => { if (b.parent === boneIndex) f.offset[i].fromArray(scale); });
    }
  }
}

/** `len` along `dir`, `thick` across it: `A3DBone::BuildAxisScaleMatrix`. */
function axisScale(dir: ThreeModule.Vector3, len: number, thick: number): ThreeModule.Matrix4 {
  const { THREE } = getThree();
  const { x, y, z } = dir.clone().normalize();
  const k = len - thick;
  return new THREE.Matrix4().set(
    thick + k * x * x, k * x * y, k * x * z, 0,
    k * x * y, thick + k * y * y, k * y * z, 0,
    k * x * z, k * y * z, thick + k * z * z, 0,
    0, 0, 0, 1,
  );
}

/** New format, `SetLocalScale` and `SetWholeScale` of `A3DBone`: each entry is
 *  (length, thickness, whole). The first two shape the segment from the parent
 *  to the bone, so they stretch the parent's skin. */
function applyNewScales(f: BoneFactors, bones: readonly Bone[], info: BoneScaleInfo): void {
  const { THREE } = getThree();
  const segments = new Map(info.entries.map((e) => [e.boneIndex, e.scale]));
  bones.forEach((bone, i) => {
    const scale = segments.get(i);
    if (!scale) return;
    f.whole[i].setScalar(scale[2]);
    if (!bones[bone.parent]) return;
    // Zero keeps the current value in the engine, which is 1 here.
    const len = scale[0] || 1;
    const thick = scale[1] || 1;
    const rel = new THREE.Matrix4().fromArray(bone.mat_relative);
    const dir = new THREE.Vector3().setFromMatrixPosition(rel);
    f.offset[i].setScalar(len);
    // Stretches along different axes don't commute: the engine goes through the
    // children in skeleton order, whatever the order in the file.
    f.skin[bone.parent].premultiply(axisScale(dir, len, thick));
    if (!bones.some((b) => b.parent === i)) {
      f.skin[i].copy(axisScale(dir.transformDirection(rel.transpose()), 1, thick));
    }
  });
}

/** `A3DSkeleton::CalcFootOffset`: where the scales move the ground point under
 *  the foot bone (the lowest one unless the file names it) at rest. */
function calcFootOffset(f: BoneFactors, bones: readonly Bone[], baseBone: string | undefined): number {
  const { THREE } = getThree();
  const rest = (scaled: boolean) => {
    const world: ThreeModule.Matrix4[] = [];
    bones.forEach((bone, i) => {
      const m = new THREE.Matrix4().fromArray(bone.mat_relative);
      if (bone.is_flipped) m.multiply(new THREE.Matrix4().makeScale(-1, 1, 1));
      if (scaled) {
        m.setPosition(new THREE.Vector3().setFromMatrixPosition(m).multiply(f.offset[i]));
        m.scale(f.whole[i]);
      }
      world.push(world[bone.parent] ? m.premultiply(world[bone.parent]) : m);
    });
    return world;
  };
  const plain = rest(false);
  const height = (i: number) => plain[i].elements[13];
  let foot = baseBone ? bones.findIndex((b) => b.name === baseBone) : -1;
  if (foot < 0) foot = bones.reduce((low, _, i) => (height(i) < height(low) ? i : low), 0);
  const ground = new THREE.Vector3().setFromMatrixPosition(plain[foot]).setY(0);
  return ground
    .applyMatrix4(plain[foot].clone().invert())
    .applyMatrix4(rest(true)[foot].multiply(f.skin[foot]))
    .y;
}

/**
 * Scale the bones, their skin and their hooks the way the engine does for an
 * ECM model. Everything is set once: clips move and turn bones but don't scale
 * them, only their bone offsets have to go through `scaleClip`.
 */
export function scaleSkeleton(skel: Skeleton, info: BoneScaleInfo): {
  /** How far the scales push the feet above the ground, in the space of clips. */
  footOffset: number;
  scaleClip(clip: ThreeModule.AnimationClip): void;
} {
  const { THREE } = getThree();
  const { boneData } = skel;
  const f: BoneFactors = {
    whole: boneData.map(() => new THREE.Vector3(1, 1, 1)),
    offset: boneData.map(() => new THREE.Vector3(1, 1, 1)),
    skin: boneData.map(() => new THREE.Matrix4()),
  };
  (info.isNew ? applyNewScales : applyOldScales)(f, boneData, info);

  boneData.forEach((_, i) => {
    const bone: ThreeModule.Bone = skel.bones[i];
    bone.scale.multiply(f.whole[i]);
    bone.position.multiply(f.offset[i]);
    skel.skeleton.boneInverses[i].premultiply(f.skin[i]);
  });

  // Effects hang on the hooks and keep their own size (`A3DGFXEx::SetParentTM`),
  // so take the inherited scale back out of the hooks. The distances from the
  // bone to the hook and from the hook to the effect do grow with the bone. Our
  // engine sources leave them alone for old scales, but the game files don't
  // agree: 白帝.ecm keeps the offsets of its unscaled twin 白帝_西陆.ecm, and the
  // effects of 2012黑帝.ecm only meet its staff this way (0.02 units off, else 0.57).
  // Exact for uniform scales; uneven old ones above a turned bone leave a skew.
  const inherited: ThreeModule.Vector3[] = [];
  boneData.forEach(({ parent }, i) => {
    inherited.push(inherited[parent] ? inherited[parent].clone().multiply(f.whole[i]) : f.whole[i]);
  });
  for (const hook of skel.hooksByName.values() as Iterable<ThreeModule.Object3D>) {
    const boneIndex = skel.bones.indexOf(hook.parent);
    if (boneIndex < 0) continue; // hangs on the model itself
    const { x, y, z } = inherited[boneIndex];
    const pos = new THREE.Vector3().setFromMatrixPosition(hook.matrix);
    hook.matrix.premultiply(new THREE.Matrix4().makeScale(1 / x, 1 / y, 1 / z));
    hook.matrix.setPosition(info.isNew ? pos.applyMatrix4(f.skin[boneIndex]) : pos);
    hook.userData.offsetScale = x;
  }
  skel.tmpRoot.updateWorldMatrix(false, true);

  const offsetByTrack = new Map(f.offset.map((o, i) => [`${skel.boneNames[i]}.position`, o]));
  return {
    footOffset: info.isNew && boneData.length > 0 ? calcFootOffset(f, boneData, info.baseBone) : 0,
    scaleClip: (clip) => {
      for (const track of clip.tracks) {
        const offset = offsetByTrack.get(track.name)?.toArray();
        if (!offset || offset.every((v) => v === 1)) continue;
        track.values = track.values.map((v, k) => v * offset[k % 3]);
      }
    },
  };
}
