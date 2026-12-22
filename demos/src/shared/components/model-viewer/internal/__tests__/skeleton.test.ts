import { describe, it, expect, beforeAll } from 'vitest';
import * as THREE from 'three';
import { buildSkeleton, resetModelRoot } from '../skeleton';
import { ensureThree } from '../three';

beforeAll(async () => { await ensureThree(); });

const IDENTITY = new THREE.Matrix4().toArray();
const shift = (x: number, y: number, z: number) =>
  new THREE.Matrix4().makeTranslation(x, y, z).toArray();

function build(bone: { mat_relative: number[]; is_flipped?: boolean }, hookBone: number) {
  const wasm = {
    parseSkeleton: () => ({
      bones: [{ name: 'root', parent: -1, mat_bone_init: IDENTITY, is_flipped: false, ...bone }],
      hooks: [{ name: 'CC_weapon', bone_index: hookBone, transform: shift(0, 1, 0) }],
    }),
  };
  return buildSkeleton(wasm as any, new Uint8Array());
}

const worldOf = (skel: ReturnType<typeof build>) => {
  skel.tmpRoot.updateMatrixWorld(true);
  return skel.hooksByName.get('CC_weapon').matrixWorld as THREE.Matrix4;
};

describe('buildSkeleton hooks', () => {
  it('parents a hook with a bone to that bone', () => {
    const skel = build({ mat_relative: shift(0, 5, 0) }, 0);
    expect(skel.hooksByName.get('CC_weapon').parent).toBe(skel.bones[0]);
  });

  it('keeps the skew of a hook transform', () => {
    const skewed = [1, 0, 0, 0, 0.04, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const wasm = {
      parseSkeleton: () => ({
        bones: [{ name: 'root', parent: -1, mat_bone_init: IDENTITY, mat_relative: IDENTITY }],
        hooks: [{ name: 'CC_weapon', bone_index: 0, transform: skewed }],
      }),
    } as any;
    const skel = buildSkeleton(wasm, new Uint8Array());
    expect(worldOf(skel).toArray()).toEqual(skewed);
  });

  it('keeps a hook without a bone in place relative to the shown bone', () => {
    // Quarter turn plus a shift, mirrored like flipped weapon bones are.
    const rel = new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(0, 5, 0)
      .multiply(new THREE.Matrix4().makeScale(-1, 1, 1));
    const skel = build({ mat_relative: rel.toArray(), is_flipped: true }, -1);
    // Engine: hook relative to the bone = inverse(mat_relative) × hook.
    const engine = rel.clone().invert().multiply(new THREE.Matrix4().fromArray(shift(0, 1, 0)));
    const shown = worldOf(skel);
    const bone = skel.bones[0].matrixWorld as THREE.Matrix4;
    const viewer = bone.clone().invert().multiply(shown);
    viewer.toArray().forEach((v, i) => expect(v).toBeCloseTo(engine.toArray()[i], 5));
  });

  it('puts the hook in engine space once a clip plays', () => {
    const skel = build({ mat_relative: shift(0, 5, 0) }, -1);
    resetModelRoot(skel.modelRoot);
    expect(new THREE.Vector3().setFromMatrixPosition(worldOf(skel)).toArray()).toEqual([0, 1, 0]);
  });
});
