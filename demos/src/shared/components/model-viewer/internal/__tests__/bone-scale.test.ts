import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildSkeleton } from '../skeleton';
import { scaleSkeleton, type BoneScaleInfo } from '../bone-scale';
import { attachToHook } from '../../../gfx-runtime/hook';
import { ensureThree } from '../three';

beforeAll(async () => { await ensureThree(); });

const shift = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);

/** A root at height 2 with a leg down to the ground and a hook on the leg. */
function build(info: BoneScaleInfo) {
  const wasm = {
    parseSkeleton: () => ({
      bones: [
        { name: 'root', parent: -1, mat_bone_init: shift(0, -2, 0).toArray(), mat_relative: shift(0, 2, 0).toArray() },
        { name: 'leg', parent: 0, mat_bone_init: shift(0, 0, 0).toArray(), mat_relative: shift(0, -2, 0).toArray() },
      ],
      hooks: [{ name: 'HH_leg', bone_index: 1, transform: shift(1, 0, 0).toArray() }],
    }),
  };
  const skel = buildSkeleton(wasm as any, new Uint8Array());
  return { skel, ...scaleSkeleton(skel, info) };
}

type Built = ReturnType<typeof build>;
const world = ({ skel }: Built, node: any) => {
  skel.tmpRoot.updateMatrixWorld(true);
  return node.matrixWorld as THREE.Matrix4;
};
/** With the branch scaled by 2: an effect one unit off a hook that is one unit
 *  off the leg ends up four units away, in its own size. */
function expectEffectMovedNotScaled(b: Built) {
  const effect = new THREE.Group();
  attachToHook(effect, {
    hookName: 'HH_leg', hookOffset: [1, 0, 0], hookYaw: 0, hookPitch: 0, hookRot: 0, bindParent: true,
  }, (name) => b.skel.hooksByName.get(name), b.skel.modelRoot);
  expect(new THREE.Vector3().setFromMatrixPosition(world(b, effect)).toArray()).toEqual([4, -2, 0]);
  expect(effect.getWorldScale(new THREE.Vector3()).toArray()).toEqual([1, 1, 1]);
}
/** Where a vertex authored at `p` and skinned to bone `i` ends up. */
const skinPoint = (b: Built, i: number, p: [number, number, number]) =>
  new THREE.Vector3(...p)
    .applyMatrix4(b.skel.skeleton.boneInverses[i])
    .applyMatrix4(world(b, b.skel.bones[i])).toArray();

const oldScale = (scaleType: number, scale: [number, number, number]): BoneScaleInfo =>
  ({ isNew: false, baseBone: undefined, entries: [{ boneIndex: 0, scale, scaleType }] });
const newScale = (boneIndex: number, scale: [number, number, number]): BoneScaleInfo =>
  ({ isNew: true, baseBone: undefined, entries: [{ boneIndex, scale, scaleType: undefined }] });

describe('old scale format', () => {
  it('scales a whole branch', () => {
    const b = build(oldScale(1, [2, 2, 2]));
    expect(skinPoint(b, 1, [1, 0, 0])).toEqual([2, -2, 0]);
    expectEffectMovedNotScaled(b);
    expect(b.footOffset).toBe(0);
  });

  it('scales one bone and the offsets of its children', () => {
    const b = build(oldScale(2, [2, 2, 2]));
    expect(skinPoint(b, 0, [1, 2, 0])).toEqual([2, 2, 0]);
    expect(skinPoint(b, 1, [1, 0, 0])).toEqual([1, -2, 0]);
  });

  it('scales one bone and leaves its children in place', () => {
    const b = build(oldScale(3, [2, 2, 2]));
    expect(skinPoint(b, 0, [1, 2, 0])).toEqual([2, 2, 0]);
    expect(skinPoint(b, 1, [1, 0, 0])).toEqual([1, 0, 0]);
  });
});

describe('new scale format', () => {
  it('scales a whole branch and finds the ground again', () => {
    const b = build(newScale(0, [1, 1, 2]));
    expect(skinPoint(b, 1, [1, 0, 0])).toEqual([2, -2, 0]);
    expectEffectMovedNotScaled(b);
    expect(b.footOffset).toBe(-2);
  });

  it('stretches the parent skin along the segment and thickens it across', () => {
    const b = build(newScale(1, [2, 3, 1]));
    // Vertex of the root halfway down the leg.
    expect(skinPoint(b, 0, [1, 1, 0])).toEqual([3, 0, 0]);
    expect(world(b, b.skel.bones[1]).elements[13]).toBe(-2);
  });
});

it('stretches a parent in the order of its bones, not of the file', () => {
  const stretch = (order: number[]) => {
    const wasm = {
      parseSkeleton: () => ({
        bones: [[0, 0, 0], [1, 0, 0], [1, 1, 0]].map(([x, y, z], i) => ({
          name: `b${i}`, parent: i ? 0 : -1,
          mat_bone_init: shift(-x, -y, -z).toArray(), mat_relative: shift(x, y, z).toArray(),
        })),
        hooks: [],
      }),
    };
    const skel = buildSkeleton(wasm as any, new Uint8Array());
    scaleSkeleton(skel, {
      isNew: true, baseBone: undefined,
      entries: order.map((boneIndex) => ({ boneIndex, scale: [boneIndex + 1, 1, 1], scaleType: undefined })),
    });
    return skel.skeleton.boneInverses[0].toArray();
  };
  expect(stretch([2, 1])).toEqual(stretch([1, 2]));
});

it('fits the bone offsets of a clip and leaves its rotations alone', () => {
  const b = build(newScale(1, [2, 1, 1]));
  const clip = new THREE.AnimationClip('walk', 1, [
    new THREE.VectorKeyframeTrack('root.position', [0], [0, 2, 0]),
    new THREE.VectorKeyframeTrack('leg.position', [0], [0, -2, 0]),
    new THREE.QuaternionKeyframeTrack('leg.quaternion', [0], [0, 0, 0, 1]),
  ]);
  b.scaleClip(clip);
  expect(clip.tracks.map((t) => [...t.values])).toEqual([[0, 2, 0], [0, -4, 0], [0, 0, 0, 1]]);
});

it('keeps the pose still from frame to frame', () => {
  const b = build(newScale(0, [1, 1, 2]));
  const mixer = new THREE.AnimationMixer(b.skel.tmpRoot);
  mixer.clipAction(new THREE.AnimationClip('stand', 1, [
    new THREE.VectorKeyframeTrack('leg.position', [0, 1], [0, -2, 0, 0, -2, 0]),
  ])).play();
  mixer.update(0.1);
  const first = skinPoint(b, 1, [1, 0, 0]);
  mixer.update(0.1);
  expect(skinPoint(b, 1, [1, 0, 0])).toEqual(first);
});
