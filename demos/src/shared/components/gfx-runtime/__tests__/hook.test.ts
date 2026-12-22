import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { attachToHook } from '../hook';

describe('attachToHook', () => {
  const bone = (name: string, pos: [number, number, number]) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(...pos);
    return b;
  };

  // Wrap a flat list of named Object3Ds in the resolver the real caller builds
  // in render-smd.ts — same prefer-hooks-then-bones logic, minimized to what
  // each test needs.
  const resolverFrom = (pts: any[]) => (name: string) =>
    name ? pts.find((p) => p.name === name) : undefined;

  it('attaches to the named attach point when bindParent=true', () => {
    const runtimeRoot = new THREE.Group();
    const bones = [bone('HH_hand', [0, 1, 0])];
    const sceneRoot = new THREE.Group();
    attachToHook(runtimeRoot, {
      hookName: 'HH_hand',
      hookOffset: [0, 0, 0],
      hookYaw: 0, hookPitch: 0, hookRot: 0,
      bindParent: true,
    }, resolverFrom(bones), sceneRoot);
    expect(runtimeRoot.parent).toBe(bones[0]);
  });

  it('prefers hook Object3Ds over bones of the same name', () => {
    const runtimeRoot = new THREE.Group();
    const boneFallback = bone('HH_zui', [0, 0, 0]);
    const hookObj = new THREE.Group();
    hookObj.name = 'HH_zui';
    const sceneRoot = new THREE.Group();
    // The resolver used in render-smd.ts always checks hooks before bones.
    const findAttachPoint = (name: string) => {
      if (!name) return undefined;
      if (name === 'HH_zui') return hookObj;
      return [boneFallback].find((b) => b.name === name);
    };
    attachToHook(runtimeRoot, {
      hookName: 'HH_zui',
      hookOffset: [0, 0, 0],
      hookYaw: 0, hookPitch: 0, hookRot: 0,
      bindParent: true,
    }, findAttachPoint, sceneRoot);
    expect(runtimeRoot.parent).toBe(hookObj);
  });

  it('falls back to sceneRoot when hookName is empty or missing', () => {
    const runtimeRoot = new THREE.Group();
    const bones = [bone('HH_hand', [0, 1, 0])];
    const sceneRoot = new THREE.Group();
    attachToHook(runtimeRoot, {
      hookName: '', hookOffset: [0, 0, 0],
      hookYaw: 0, hookPitch: 0, hookRot: 0,
      bindParent: true,
    }, resolverFrom(bones), sceneRoot);
    expect(runtimeRoot.parent).toBe(sceneRoot);
  });

  it('freezes at spawn location when bindParent=false', () => {
    const runtimeRoot = new THREE.Group();
    const b = bone('HH_hand', [0, 1, 0]);
    b.updateMatrixWorld(true);
    const sceneRoot = new THREE.Group();
    attachToHook(runtimeRoot, {
      hookName: 'HH_hand', hookOffset: [0, 0, 0],
      hookYaw: 0, hookPitch: 0, hookRot: 0,
      bindParent: false,
    }, resolverFrom([b]), sceneRoot);
    expect(runtimeRoot.parent).toBe(sceneRoot);
    expect(runtimeRoot.position.y).toBeCloseTo(1);
  });

  it('applies the offset and rotation relative to the model when there is no hook', () => {
    const runtimeRoot = new THREE.Group();
    const sceneRoot = new THREE.Group();
    attachToHook(runtimeRoot, {
      hookName: '', hookOffset: [1, 2, 3],
      hookYaw: Math.PI / 2, hookPitch: 0, hookRot: 0,
      bindParent: true,
    }, resolverFrom([]), sceneRoot);
    sceneRoot.updateMatrixWorld(true);
    // (1,0,0) turned by yaw 90° is (0,0,-1), then offset by (1,2,3).
    const p = new THREE.Vector3(1, 0, 0).applyMatrix4(runtimeRoot.matrixWorld);
    expect(p.toArray().map((v) => +v.toFixed(5))).toEqual([1, 2, 2]);
  });

  it('bindParent=false keeps the hook-space offset, model shift and gfx scale', () => {
    const runtimeRoot = new THREE.Group();
    runtimeRoot.scale.setScalar(2);
    const sceneRoot = new THREE.Group();
    sceneRoot.position.y = -1;
    const b = bone('HH_hand', [0, 1, 0]);
    b.rotation.z = Math.PI / 2;
    sceneRoot.add(b);
    attachToHook(runtimeRoot, {
      hookName: 'HH_hand', hookOffset: [1, 0, 0],
      hookYaw: 0, hookPitch: 0, hookRot: 0,
      bindParent: false,
    }, resolverFrom([b]), sceneRoot);
    b.position.x = 10; // later bone motion must not drag the effect
    sceneRoot.updateMatrixWorld(true);
    const at = (x: number) => new THREE.Vector3(x, 0, 0)
      .applyMatrix4(runtimeRoot.matrixWorld).toArray().map((v) => +v.toFixed(5) + 0);
    expect(at(0)).toEqual([0, 1, 0]);
    expect(at(1)).toEqual([0, 3, 0]);
  });

  it('hookName not resolved falls back to sceneRoot (with bindParent=true)', () => {
    const runtimeRoot = new THREE.Group();
    const sceneRoot = new THREE.Group();
    attachToHook(runtimeRoot, {
      hookName: 'HH_missing',
      hookOffset: [0, 0, 0],
      hookYaw: 0, hookPitch: 0, hookRot: 0,
      bindParent: true,
    }, resolverFrom([]), sceneRoot);
    expect(runtimeRoot.parent).toBe(sceneRoot);
  });

  it('composes the hook rotation like the engine: yaw first, roll last', () => {
    const hook = new THREE.Group();
    hook.name = 'HH_weapon';
    const runtimeRoot = new THREE.Group();
    attachToHook(runtimeRoot, {
      hookName: 'HH_weapon',
      hookOffset: [0, 0, 0],
      hookYaw: Math.PI / 2, hookPitch: 0, hookRot: Math.PI / 2,
      bindParent: true,
    }, resolverFrom([hook]), new THREE.Group());
    runtimeRoot.updateMatrixWorld(true);
    // D3D row vectors: (1,0,0) * RotY(90°) = (0,0,-1), then RotZ(90°) keeps it.
    // Roll first would give (0,1,0) instead.
    const x = new THREE.Vector3(1, 0, 0).applyQuaternion(runtimeRoot.quaternion);
    expect(x.toArray().map((v) => +v.toFixed(5) + 0)).toEqual([0, 0, -1]);
  });

  it('applies hook pitch before yaw', () => {
    const hook = new THREE.Group();
    hook.name = 'HH_weapon';
    const runtimeRoot = new THREE.Group();
    attachToHook(runtimeRoot, {
      hookName: 'HH_weapon',
      hookOffset: [0, 0, 0],
      hookYaw: Math.PI / 2, hookPitch: Math.PI / 2, hookRot: 0,
      bindParent: true,
    }, resolverFrom([hook]), new THREE.Group());
    // D3D row vectors: (0,1,0) * RotX(90°) = (0,0,1), then * RotY(90°) = (1,0,0).
    // Yaw first would give (0,0,1) instead.
    const y = new THREE.Vector3(0, 1, 0).applyQuaternion(runtimeRoot.quaternion);
    expect(y.toArray().map((v) => +v.toFixed(5) + 0)).toEqual([1, 0, 0]);
  });
});
