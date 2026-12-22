import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createGrowth } from '../growth';
import { createNoise } from '../../../gfx/util/noise';
import { buildLightningPath, buildOffsets, sampleAmplitude } from '../path';
import { spawnLightningRuntime } from '../runtime';
import { minimalParticleElement, minimalSpawnOpts } from '../../__tests__/_fixtures';

const noise_ctrl = { buf_len: 256, amplitude: 2, wave_len: 1, persistence: 0.25, octave_num: 5 };

function fields(overrides: Record<string, unknown> = {}): any {
  return {
    noise_ctrl, start_pos: [0, 0, 0], end_pos: [0, 2, 0],
    segs: 4, light_num: 1, wave_len: 0.2, interval: 100,
    width_start: 0.1, width_end: 0.1, width_mid: 0.3,
    alpha_start: 1, alpha_end: 0, alpha_mid: 0.5,
    amplitude: 0, amplitude_trans: undefined,
    pos1_enable: false, pos2_enable: false,
    use_normal: false, normal: [0, 0, 0], filter_type: 1,
    ...overrides,
  };
}

function kps(time_span: number, controllers: any[] = [], extra: Record<string, unknown> = {}): any {
  return {
    start_time: 0,
    keypoints: [{
      interpolate_mode: 0, time_span, position: [0, 0, 0], color: 0xffffffff, scale: 1,
      direction: [0, 0, 0, 1], rad_2d: 0, controllers, ...extra,
    }],
  };
}

const curve = [{ body: { kind: 'curve_move', calc_dir: false, vertices: [[0, 0, 0], [0, 1, 0], [0, 2, 0]] } }];

function run(body: any, key_point_set: any, seconds: number, opts: Record<string, unknown> = {}) {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 1, 5);
  const element = { ...minimalParticleElement(), body, key_point_set };
  const rt = spawnLightningRuntime(body, minimalSpawnOpts(THREE, { element, camera, ...opts }) as any);
  rt.tick(seconds);
  let mesh: any = null;
  rt.root.traverse((o: any) => { if (o.isMesh) mesh = o; });
  const rows = mesh ? mesh.geometry.drawRange.count / 6 + (mesh.geometry.drawRange.count ? 1 : 0) : 0;
  const attr = (name: string, i: number) => {
    const a = mesh.geometry.attributes[name];
    return Array.from(a.array.slice(i * a.itemSize, (i + 1) * a.itemSize)) as number[];
  };
  return { rt, mesh, rows, attr };
}

describe('lightning path', () => {
  it('runs back and forth between the ends for several bolts', () => {
    const path = buildLightningPath(fields({ segs: 2, light_num: 3 }), undefined)!;
    expect(path.points.map((p) => p.along)).toEqual([0, 0.5, 1, 0.5, 0, 0.5, 1]);
    expect(path.points[2].pos).toEqual([0, 2, 0]);
  });

  it('follows the curve of the first keypoint as a single bolt', () => {
    const path = buildLightningPath(fields({ light_num: 3 }), kps(-1, curve))!;
    expect(path.curved).toBe(true);
    expect(path.points).toHaveLength(5);
    expect(path.length).toBeCloseTo(2);
    expect(path.points[4].pos[1]).toBeCloseTo(2);
  });

  it('does not exist with too few segments or curve vertices', () => {
    expect(buildLightningPath(fields({ segs: 1 }), undefined)).toBeNull();
    const short = [{ body: { ...curve[0].body, vertices: [[0, 0, 0], [0, 1, 0]] } }];
    expect(buildLightningPath(fields(), kps(-1, short))).toBeNull();
  });

  it('shakes inner points sideways and keeps the ends in place', () => {
    const path = buildLightningPath(fields(), undefined)!;
    const offsets = buildOffsets(path, fields(), () => [0.3, 1.5], () => 0.5);
    expect(offsets[0]).toEqual([0, 0, 0]);
    expect(offsets[4]).toEqual([0, 0, 0]);
    expect(Math.hypot(...offsets[2])).toBeCloseTo(1.5);
    expect(offsets[2][1]).toBeCloseTo(0);
  });

  it('keeps noise within its amplitude', () => {
    const noise = createNoise(noise_ctrl, Math.random);
    for (let x = 0; x < 50; x += 0.37) {
      for (const v of noise(x)) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(2);
      }
    }
  });

  it('animates the amplitude and holds its last value', () => {
    const f = fields({
      amplitude_trans: { dest_num: 2, start_time: 100, dest_values: [1, 3, 2], trans_times: [100, 50] },
    });
    expect([0, 150, 200, 225, 900].map((t) => sampleAmplitude(f, t))).toEqual([1, 2, 3, 2.5, 2]);
  });
});

describe('growing lightning_ex', () => {
  const body = (o = {}): any => ({
    kind: 'lightning_ex', fields: fields(), is_append: true, render_side: 0,
    is_tail_disappear: true, verts_life: 200, is_tail_fadeout: true, ...o,
  });

  it('adds points over the first keypoint and drops them after their life', () => {
    const g = createGrowth(body(), kps(500), 5)!;
    expect(g.range(50)).toEqual({ first: 0, end: 0 });
    expect(g.range(250)).toEqual({ first: 0, end: 2 });
    expect(g.range(450)).toEqual({ first: 2, end: 4 });
    expect(g.range(2000)).toEqual({ first: 5, end: 5 });
    expect(g.fade(0, 200)).toBeCloseTo(0.5);
  });

  it('keeps points that do not expire', () => {
    const g = createGrowth(body({ is_tail_disappear: false }), kps(500), 5)!;
    expect(g.range(9000)).toEqual({ first: 0, end: 5 });
  });

  it('is whole from the start without is_append', () => {
    expect(createGrowth(body({ is_append: false }), kps(500), 5)).toBeNull();
  });

  it('starts over when the keypoints loop', () => {
    const still = body({ is_tail_disappear: false });
    expect(run(still, kps(500, curve), 0.45).rows).toBe(4);
    const looped = { ...minimalParticleElement(), body: still, key_point_set: kps(500, curve), repeat_count: -1 };
    expect(run(still, looped.key_point_set, 0.72, { element: looped }).rows).toBe(2);
  });

  it('disappears for good after the last repeat', () => {
    const { rt, mesh } = run(body(), kps(500, curve), 0.72);
    expect(mesh.visible).toBe(false);
    expect(rt.finished!()).toBe(true);
  });
});

describe('spawnLightningRuntime', () => {
  const body = { kind: 'lightning', fields: fields() };

  it('draws a ribbon facing the camera with the width and alpha profile', () => {
    const { attr, rows, mesh } = run(body, undefined, 0.01);
    expect(rows).toBe(5);
    const a = attr('position', 4), b = attr('position', 5); // middle row
    expect(Math.abs(a[0] - b[0])).toBeCloseTo(0.6); // half-width 0.3
    expect(a[1]).toBeCloseTo(1);
    expect(a[2]).toBeCloseTo(b[2]);
    expect(attr('color', 4)[3]).toBeCloseTo(0.5);
    expect(attr('color', 8)[3]).toBe(0);
    expect(attr('uv', 8)).toEqual([1, 1]);
    expect(attr('uv', 9)).toEqual([1, 0]);
    expect(mesh.material.opacity).toBe(1);
  });

  it('widens with the keypoint scale without moving the ends', () => {
    const { attr, mesh } = run(body, kps(-1, [], { scale: 2 }), 0.01);
    expect(Math.abs(attr('position', 4)[0] - attr('position', 5)[0])).toBeCloseTo(1.2);
    mesh.updateWorldMatrix(true, false);
    expect(new THREE.Vector3(...attr('position', 8)).applyMatrix4(mesh.matrixWorld).y).toBeCloseTo(2);
  });

  it('ignores keypoint transforms on a curve', () => {
    const { mesh } = run(body, kps(-1, curve, { position: [5, 0, 0] }), 0.01);
    mesh.updateWorldMatrix(true, false);
    expect(new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld).x).toBe(0);
  });

  it('puts a one-sided ribbon next to its path', () => {
    const ex = { kind: 'lightning_ex', fields: fields(), is_append: false, render_side: 1 };
    const { attr } = run(ex, undefined, 0.01);
    expect(attr('position', 4)[0]).toBeCloseTo(0);
    expect(Math.abs(attr('position', 5)[0])).toBeCloseTo(0.6);
  });

  it('fades with the enclosing GFX and ends with the time span', () => {
    const { mesh, rt } = run(body, undefined, 0.5, { alpha: { value: 0.25 }, timeSpanSec: 0.4 });
    expect(mesh.material.opacity).toBeCloseTo(0.25);
    expect(rt.finished!()).toBe(true);
  });

  it('draws nothing without a texture', () => {
    const { mesh } = run(body, undefined, 0.1, { preloadedTextures: new Map() });
    expect(mesh).toBeNull();
  });
});
