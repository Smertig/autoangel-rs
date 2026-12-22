import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { spawnDecalRuntime } from '../decal/runtime';
import { minimalSpawnOpts } from './_fixtures';
import { EMPTY_PACKAGE_VIEW } from '@shared/package';

function decalBody(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    kind: 'decal',
    width: 1,
    height: 1,
    rot_from_view: false,
    ...overrides,
  } as any;
}

function decalElement(typeId: 100 | 101 | 102, overrides: Partial<Record<string, unknown>> = {}) {
  return {
    type_id: typeId,
    name: 'D',
    src_blend: 5, dest_blend: 6,
    repeat_count: 0, repeat_delay: 0,
    tex_file: 'd.dds', tex_row: 1, tex_col: 1, tex_interval: 0,
    tile_mode: 0, tex_speed: [0, 0], u_reverse: 0, v_reverse: 0, uv_exchg: 0,
    z_enable: 0, is_dummy: 0, dummy_ele: '', warp: 0, priority: 0,
    body: decalBody(),
    affectors: [],
    key_point_set: undefined,
    ...overrides,
  } as any;
}

describe('spawnDecalRuntime', () => {
  it('returns a runtime with an outer Group root for type 100', () => {
    const rt = spawnDecalRuntime(decalBody(), {
      ...minimalSpawnOpts(THREE),
      element: decalElement(100),
    });
    expect(rt.root.type).toBe('Group');
    expect(rt.root.children.length).toBe(1);
    expect(rt.root.children[0].children.length).toBe(1);
    rt.dispose();
  });

  it('preserves the engine-cross structure for type 102 (Group of two meshes)', () => {
    const rt = spawnDecalRuntime(decalBody(), {
      ...minimalSpawnOpts(THREE),
      element: decalElement(102),
    });
    // root → animated group → decal cross (Group with 2 child Meshes).
    const decalRoot = rt.root.children[0].children[0];
    expect((decalRoot as any).type).toBe('Group');
    expect((decalRoot as any).children.length).toBe(2);
    rt.dispose();
  });

  it('ticks cleanly and finishes when timeSpanSec elapses', () => {
    const rt = spawnDecalRuntime(decalBody(), {
      ...minimalSpawnOpts(THREE, { timeSpanSec: 0.1 }),
      element: decalElement(100),
    });
    rt.tick(0.05);
    expect(rt.finished?.()).toBe(false);
    rt.tick(0.1);
    expect(rt.finished?.()).toBe(true);
    rt.dispose();
  });

  it('returns a noop runtime when tex_file is empty', () => {
    const rt = spawnDecalRuntime(decalBody(), {
      ...minimalSpawnOpts(THREE),
      element: decalElement(100, { tex_file: '' }),
    });
    expect(rt.root.children.length).toBe(0);
    rt.dispose();
  });

  it('draws type 101 as a sprite', () => {
    const rt = spawnDecalRuntime(decalBody(), {
      ...minimalSpawnOpts(THREE),
      element: decalElement(101),
    });
    expect(rt.root.children[0].children[0]).toBeInstanceOf(THREE.Sprite);
    rt.dispose();
  });

  it('dispose before async texture load resolves does not crash', async () => {
    const rt = spawnDecalRuntime(decalBody(), {
      ...minimalSpawnOpts(THREE),
      element: decalElement(100),
      // resolveTexturePath returns null → async tail no-ops
      pkg: EMPTY_PACKAGE_VIEW,
    });
    rt.dispose();
    await new Promise((r) => setTimeout(r, 0));
    expect(true).toBe(true);
  });

  it('animates the group position via element key_point_set', () => {
    const kps = {
      start_time: 0,
      keypoints: [
        {
          time_span: 100,
          interpolate_mode: 1,
          color: 0xffffffff,
          position: [0, 0, 0],
          scale: 1,
          direction: [0, 0, 0, 1],
          rad_2d: 0,
          controllers: [],
        },
        {
          time_span: 100,
          interpolate_mode: 1,
          color: 0xffffffff,
          position: [10, 0, 0],
          scale: 1,
          direction: [0, 0, 0, 1],
          rad_2d: 0,
          controllers: [],
        },
      ],
    };
    const element = decalElement(100, { key_point_set: kps });
    const rt = spawnDecalRuntime(decalBody(), {
      ...minimalSpawnOpts(THREE),
      element,
    });
    rt.tick(0.05); // 50 ms at gfxSpeed=1
    expect(rt.root.children[0].position.x).toBeCloseTo(5, 1);
    rt.dispose();
  });

  const staticKps = (position: number[], direction: number[]) => ({
    start_time: 0,
    keypoints: [{
      time_span: -1, interpolate_mode: 0, color: 0xffffffff,
      position, scale: 1, direction, rad_2d: 0, controllers: [],
    }],
  });
  // 90° about X: the element's +Z becomes -Y.
  const QX90 = [Math.SQRT1_2, 0, 0, Math.SQRT1_2];

  it('keeps keypoint scale and direction on the group, not doubled on the mesh', () => {
    for (const typeId of [100, 102] as const) {
      const kps = staticKps([0, 0, 0], QX90);
      kps.keypoints[0].scale = 2;
      const rt = spawnDecalRuntime(decalBody(), {
        ...minimalSpawnOpts(THREE),
        element: decalElement(typeId, { key_point_set: kps }),
      });
      rt.tick(0.016);
      rt.root.updateMatrixWorld(true);
      const mesh = rt.root.children[0].children[0];
      const q = mesh.getWorldQuaternion(new THREE.Quaternion());
      const s = mesh.getWorldScale(new THREE.Vector3());
      const z = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
      expect(s.x).toBeCloseTo(2);
      expect(z.y).toBeCloseTo(-1); // one 90° turn about X, not two
      rt.dispose();
    }
  });

  it('sets rad_2d as an absolute roll every tick instead of accumulating it', () => {
    const kps = staticKps([0, 0, 0], [0, 0, 0, 1]);
    kps.keypoints[0].rad_2d = Math.PI / 4;
    const rt = spawnDecalRuntime(decalBody(), {
      ...minimalSpawnOpts(THREE),
      element: decalElement(100, { key_point_set: kps }),
    });
    for (let i = 0; i < 3; i++) rt.tick(0.016);
    const mesh = rt.root.children[0].children[0];
    expect(new THREE.Euler().setFromQuaternion(mesh.quaternion).z).toBeCloseTo(Math.PI / 4);
    rt.dispose();
  });

  it('applies the keypoint transform once (group only, not the mesh again)', () => {
    const rt = spawnDecalRuntime(decalBody(), {
      ...minimalSpawnOpts(THREE),
      element: decalElement(100, { key_point_set: staticKps([0, -1, 0], QX90) }),
    });
    rt.tick(0.016);
    const mesh = rt.root.children[0].children[0];
    rt.root.updateMatrixWorld(true);
    const p = mesh.getWorldPosition(new THREE.Vector3());
    expect(p.toArray().map((v: number) => +v.toFixed(5) + 0)).toEqual([0, -1, 0]);
    rt.dispose();
  });

  it('rot_from_view: quad height follows the element +Z axis and faces the camera', () => {
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(5, 0, 0);
    const rt = spawnDecalRuntime(decalBody({ rot_from_view: true }), {
      ...minimalSpawnOpts(THREE),
      camera,
      element: decalElement(100, { key_point_set: staticKps([0, 0, 0], QX90) }),
    });
    rt.tick(0.016);
    rt.root.updateMatrixWorld(true);
    const mesh = rt.root.children[0].children[0];
    const q = mesh.getWorldQuaternion(new THREE.Quaternion());
    const height = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    // The top edge points along the element's +Z, which QX90 turns to -Y.
    expect(height.y).toBeCloseTo(-1);
    // Normal points away from the camera (vView = element − camera).
    expect(normal.x).toBeCloseTo(-1);
    rt.dispose();
  });

  // World-space height axis and normal of the decal quad.
  const quadAxes = (rt: { root: any }) => {
    rt.root.updateMatrixWorld(true);
    const q = rt.root.children[0].children[0].getWorldQuaternion(new THREE.Quaternion());
    return {
      height: new THREE.Vector3(0, 1, 0).applyQuaternion(q),
      normal: new THREE.Vector3(0, 0, 1).applyQuaternion(q),
    };
  };

  it('rot_from_view follows a moving camera without keypoints, under a rotated ancestor', () => {
    const camera = new THREE.PerspectiveCamera();
    const rt = spawnDecalRuntime(decalBody({ rot_from_view: true }), {
      ...minimalSpawnOpts(THREE),
      camera,
      element: decalElement(100),
    });
    // Hook-like ancestor: element +Z ends up along world +Y.
    const hook = new THREE.Group();
    hook.rotation.x = -Math.PI / 2;
    hook.add(rt.root);
    camera.position.set(5, 0, 0);
    rt.tick(0.016);
    let { height, normal } = quadAxes(rt);
    expect(Math.abs(height.y)).toBeCloseTo(1);
    expect(normal.x).toBeCloseTo(-1);
    camera.position.set(0, 0, 5);
    rt.tick(0.016);
    ({ height, normal } = quadAxes(rt));
    expect(Math.abs(height.y)).toBeCloseTo(1);
    expect(normal.z).toBeCloseTo(-1);
    rt.dispose();
  });

  it('rot_from_view keeps the last orientation when the camera looks along the axis', () => {
    const camera = new THREE.PerspectiveCamera();
    const rt = spawnDecalRuntime(decalBody({ rot_from_view: true }), {
      ...minimalSpawnOpts(THREE),
      camera,
      element: decalElement(100),
    });
    // First frame already straight along +Z: billboard plane, not flat XY.
    camera.position.set(0, 0, 5);
    rt.tick(0.016);
    expect(Math.abs(quadAxes(rt).height.z)).toBeCloseTo(1);
    camera.position.set(5, 0.001, 0);
    rt.tick(0.016);
    const before = quadAxes(rt);
    camera.position.set(0, 0, 5);
    rt.tick(0.016);
    const after = quadAxes(rt);
    expect(after.height.distanceTo(before.height)).toBeCloseTo(0);
    expect(after.normal.distanceTo(before.normal)).toBeCloseTo(0);
    rt.dispose();
  });
});
