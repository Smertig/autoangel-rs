import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { spawnElementRuntime } from '../../registry';
import { createPackageView } from '@shared/package';
import { normalizePath } from '@shared/util/path';
import { minimalParticleBody, minimalParticleElement, minimalSpawnOpts } from '../../__tests__/_fixtures';

const kps = (over: Record<string, unknown> = {}) => ({
  start_time: 0,
  keypoints: [{
    interpolate_mode: 1, time_span: -1, position: [0, 0, 0], color: 0xffffffff,
    scale: 1, direction: [0, 0, 0, 1], rad_2d: 0, controllers: [], ...over,
  }],
});

const HALO = 'gfx/halo.gfx';
const haloDecal = {
  ...minimalParticleElement(), type_id: 100, tex_file: 'd.dds',
  body: { kind: 'decal', width: 1, height: 1, rot_from_view: false },
  key_point_set: kps(),
};
const template = {
  ...minimalParticleElement(), type_id: 200, name: 'halo', is_dummy: 1, tex_file: '',
  body: { kind: 'container', gfx_path: 'halo.gfx', play_speed: 1, dummy_use_g_scale: false },
  // Clones must ignore this one.
  key_point_set: kps({ position: [100, 0, 0] }),
};

/** One particle per second, alive for 2.5 s, sitting at the emitter. */
function emitter(emitterOver: Record<string, unknown> = {}, over: Record<string, unknown> = {}) {
  const body = minimalParticleBody();
  Object.assign(body.emitter, { emission_rate: 1, ttl: 2.5 }, emitterOver);
  return { ...minimalParticleElement(), tex_file: '', dummy_ele: 'halo', body, ...over };
}

function spawn(element: any, over: Record<string, unknown> = {}) {
  const opts = minimalSpawnOpts(THREE, { element, siblings: [element, template], ...over });
  opts.preloadedGfx.set(HALO, { elements: [haloDecal] });
  const known = [HALO, ...opts.preloadedTextures.keys()];
  opts.pkg = createPackageView({
    getData: async () => { throw new Error('unused'); },
    resolve: (p) => known.find((k) => k === normalizePath(p)) ?? null,
    list: () => [],
  });
  return spawnElementRuntime(element.body, opts);
}

const halos = (rt: { root: THREE.Object3D }) => {
  const found: THREE.Mesh[] = [];
  rt.root.updateMatrixWorld(true);
  rt.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) found.push(o as THREE.Mesh); });
  return found;
};
const worldScale = (o: THREE.Object3D) => o.getWorldScale(new THREE.Vector3()).x;

describe('particles with a dummy element', () => {
  it('draws one clone per live particle, even without a texture of their own', () => {
    const rt = spawn(emitter());
    expect(halos(rt)).toHaveLength(0);
    rt.tick(1);
    expect(halos(rt)).toHaveLength(1);
    rt.tick(1);
    expect(halos(rt)).toHaveLength(2);
    // The first particle dies while the third is born.
    rt.tick(1);
    expect(halos(rt)).toHaveLength(2);
    rt.dispose();
    expect(halos(rt)).toHaveLength(0);
  });

  it('places clones on their particles, not by the template keypoints', () => {
    const rt = spawn(emitter({ speed: 2 }));
    rt.tick(1);
    rt.tick(0.5);
    const p = halos(rt)[0].getWorldPosition(new THREE.Vector3());
    expect(p.x).toBeCloseTo(0);
    expect(p.length()).toBeCloseTo(3);
    rt.dispose();
  });

  it('scales clones by the particle only, plus the GFX scale on request', () => {
    const element = emitter({ scale_min: 0.5, scale_max: 0.5 }, { key_point_set: kps({ scale: 3 }) });
    const plain = spawn(element, { gfxScale: 2 });
    plain.tick(1);
    expect(worldScale(halos(plain)[0])).toBeCloseTo(0.5);
    const scaled = { ...template, body: { ...template.body, dummy_use_g_scale: true } };
    const withGfx = spawn(element, { gfxScale: 2, siblings: [element, scaled] });
    withGfx.tick(1);
    expect(worldScale(halos(withGfx)[0])).toBeCloseTo(1);
    plain.dispose();
    withGfx.dispose();
  });

  it('fades clones with the particle, the emitter and the enclosing GFX', () => {
    const element = emitter(
      { color_min: 0x80ffffff, color_max: 0x80ffffff },
      { key_point_set: kps({ color: 0x80ffffff }) },
    );
    const rt = spawn(element, { alpha: { value: 0.5 } });
    rt.tick(1);
    const material = halos(rt)[0].material as THREE.Material;
    expect(material.opacity).toBeCloseTo((128 / 255) ** 2 * 0.5);
    rt.dispose();
  });

  it('turns clones along the movement for facing emitters', () => {
    const element = emitter({ speed: 2 });
    element.body.facing = 1;
    const rt = spawn(element);
    rt.tick(1);
    rt.tick(0.5);
    const halo = halos(rt)[0];
    const forward = new THREE.Vector3(0, 0, 1)
      .applyQuaternion(halo.getWorldQuaternion(new THREE.Quaternion()));
    const travelled = halo.getWorldPosition(new THREE.Vector3()).normalize();
    expect(forward.distanceTo(travelled)).toBeCloseTo(0);
    rt.dispose();
  });

  it('draws a trail behind each moving particle in its color and scale', () => {
    const trail = {
      ...minimalParticleElement(), type_id: 110, name: 'halo', is_dummy: 1,
      body: {
        kind: 'trail', org_pos1: [1, 0, 0], org_pos2: [-1, 0, 0], seg_life: 1000,
        enable_mat: false, enable_org_pos1: false, enable_org_pos2: false,
      },
    };
    const element = emitter({ speed: 2, color_min: 0xffff0000, color_max: 0xffff0000 });
    const rt = spawn(element, { siblings: [element, trail] });
    rt.tick(1);
    rt.tick(0.5);
    const { geometry } = halos(rt)[0];
    expect(geometry.drawRange.count).toBe(6); // two positions
    expect(Array.from(geometry.attributes.color.array.slice(8, 12))).toEqual([1, 0, 0, 1]);
    const at = (v: number) => new THREE.Vector3().fromBufferAttribute(geometry.attributes.position, v);
    expect(at(2).distanceTo(at(3))).toBeCloseTo(2);
    expect(at(0).distanceTo(at(2))).toBeCloseTo(1);
    rt.dispose();
  });

  it('stays empty when the named element is missing or not a template', () => {
    const element = emitter();
    for (const siblings of [undefined, [element], [{ ...template, is_dummy: 0 }]]) {
      const rt = spawn(element, { siblings });
      rt.tick(1);
      expect(halos(rt)).toHaveLength(0);
      rt.dispose();
    }
  });
});
