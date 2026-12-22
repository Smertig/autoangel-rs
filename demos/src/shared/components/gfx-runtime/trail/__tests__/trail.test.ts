import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { ageKeys, MAX_LINE_KEYS, smoothKeys, type TrailKey } from '../keys';
import { spawnTrailRuntime } from '../runtime';
import { minimalParticleElement, minimalSpawnOpts } from '../../__tests__/_fixtures';

const key = (x: number, life = 100): TrailKey => ({
  a: new THREE.Vector3(x, 0, 0), b: new THREE.Vector3(x, 1, 0), life, rgba: [1, 1, 1, 1],
});

function trail(over: Record<string, unknown> = {}): any {
  return {
    kind: 'trail', org_pos1: [0, 1, 0], org_pos2: [0, -1, 0], seg_life: 400,
    enable_mat: false, enable_org_pos1: false, enable_org_pos2: false,
    bind: false, spline: 0, ...over,
  };
}

function kps(over: Record<string, unknown> = {}): any {
  return {
    start_time: 0,
    keypoints: [{
      interpolate_mode: 0, time_span: -1, position: [0, 0, 0], color: 0xffffffff, scale: 1,
      direction: [0, 0, 0, 1], rad_2d: 0, controllers: [], ...over,
    }],
  };
}

function setup(body = trail(), key_point_set = kps(), opts: Record<string, unknown> = {}, over = {}) {
  const element = { ...minimalParticleElement(), body, key_point_set, ...over };
  const rt = spawnTrailRuntime(body, minimalSpawnOpts(THREE, { element, ...opts }) as any);
  const parent = new THREE.Group();
  parent.add(rt.root);
  const mesh = () => {
    let found: any = null;
    rt.root.traverse((o: any) => { if (o.isMesh) found = o; });
    return found as THREE.Mesh | null;
  };
  return {
    rt, parent, mesh,
    rows: () => {
      const { count } = mesh()!.geometry.drawRange;
      return count ? count / 6 + 1 : 0;
    },
    /** World position of a vertex as the renderer sees it. */
    vertex: (i: number) => {
      parent.updateMatrixWorld(true);
      return new THREE.Vector3()
        .fromBufferAttribute(mesh()!.geometry.attributes.position as any, i)
        .applyMatrix4(mesh()!.matrixWorld);
    },
    alpha: (i: number) => mesh()!.geometry.attributes.color.getW(i),
  };
}

describe('trail keys', () => {
  it('drops a dead key with all the older ones', () => {
    const keys = [key(0, 50), key(1, 10), key(2, 60)];
    ageKeys(keys, 20);
    expect(keys.map((k) => k.life)).toEqual([40]);
  });

  it('smooths through every key', () => {
    const rows = smoothKeys([key(0, 100), key(1, 200), key(3, 300)]);
    expect(rows).toHaveLength(21);
    expect(rows[10].a.x).toBeCloseTo(1);
    expect(rows[20].a.x).toBeCloseTo(3);
    expect(rows[5].life).toBeCloseTo(150);
    // Hermite midpoint: 0.5 + (0.5 - 1.5) / 8.
    expect(rows[5].a.x).toBeCloseTo(0.375);
  });
});

describe('spawnTrailRuntime', () => {
  it('leaves past positions where they were while the parent moves on', () => {
    const t = setup();
    t.rt.tick(0.1);
    t.parent.position.x = 5;
    t.rt.tick(0.1);
    expect(t.rows()).toBe(2);
    expect(t.vertex(0).toArray()).toEqual([0, 1, 0]);
    expect(t.vertex(2).toArray()).toEqual([5, 1, 0]);
    expect(t.vertex(3).toArray()).toEqual([5, -1, 0]);
  });

  it('carries a bound trail along with the parent', () => {
    const t = setup(trail({ bind: true }));
    t.rt.tick(0.1);
    t.parent.position.x = 5;
    t.rt.tick(0.1);
    expect(t.vertex(0).x).toBeCloseTo(5);
  });

  it('keeps only the newest positions of a line trail when full', () => {
    const t = setup(trail({ seg_life: 60_000 }));
    for (let i = 0; i < 300; i++) {
      t.parent.position.x = i;
      t.rt.tick(0.01);
    }
    expect(t.rows()).toBe(MAX_LINE_KEYS);
    expect(t.vertex(0).x).toBe(300 - MAX_LINE_KEYS);
  });

  it('keeps every live position of a spline trail', () => {
    const t = setup(trail({ seg_life: 60_000, spline: 1 }));
    for (let i = 0; i < 300; i++) {
      t.parent.position.x = i;
      t.rt.tick(0.01);
    }
    expect(t.rows()).toBe(299 * 10 + 1);
    expect(t.vertex(0).x).toBe(0);
    expect(t.vertex(299 * 10 * 2).x).toBe(299);
  });

  it('fades positions out within their life', () => {
    const t = setup();
    t.rt.tick(0.1);
    t.rt.tick(0.1);
    expect(t.alpha(0)).toBeCloseTo(0.75);
    expect(t.alpha(2)).toBeCloseTo(1);
    t.rt.tick(1);
    expect(t.rows()).toBe(0);
  });

  it('adds positions in between on a fast turn', () => {
    const t = setup();
    t.rt.tick(0.1);
    t.parent.rotation.z = Math.PI / 2;
    t.rt.tick(0.1);
    // 45 degrees between the quaternions, one position per 6.
    expect(t.rows()).toBe(9);
    expect(t.vertex(8).length()).toBeCloseTo(1);
  });

  it('widens by the keypoint scale and the scale of the parents', () => {
    const t = setup(trail(), kps({ scale: 3 }), { gfxScale: 2 });
    t.rt.tick(0.1);
    t.rt.tick(0.1);
    expect(t.vertex(0).distanceTo(t.vertex(1))).toBeCloseTo(12);
  });

  it('starts afresh when its keypoints repeat', () => {
    const t = setup(trail(), kps({ time_span: 250 }), {}, { repeat_count: -1 });
    t.rt.tick(0.1);
    t.rt.tick(0.1);
    expect(t.rows()).toBe(2);
    t.rt.tick(0.1);
    expect(t.rows()).toBe(0);
  });

  it('disappears with its last keypoint', () => {
    const t = setup(trail(), kps({ time_span: 250 }));
    t.rt.tick(0.1);
    t.rt.tick(0.1);
    expect(t.mesh()!.visible).toBe(true);
    t.rt.tick(0.1);
    expect(t.mesh()!.visible).toBe(false);
    expect(t.rt.finished!()).toBe(true);
  });

  it('draws nothing for trails fed by the game', () => {
    for (const flag of ['enable_mat', 'enable_org_pos1', 'enable_org_pos2']) {
      expect(setup(trail({ [flag]: true })).mesh()).toBeNull();
    }
  });
});
