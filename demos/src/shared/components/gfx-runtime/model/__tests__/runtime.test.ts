import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { spawnElementRuntime } from '../../registry';
import { minimalParticleElement, minimalSpawnOpts, pkgFrom } from '../../__tests__/_fixtures';
import type { PreloadedModel } from '../load';

const PATH = 'gfx/models/a/a.smd';

/** One triangle on a bone that the action `go` moves by +X 1 in a second. */
function createModel(map: THREE.Texture | null = new THREE.Texture()): PreloadedModel {
  const bone = new THREE.Bone();
  bone.name = 'root';
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardMaterial({ map }));
  mesh.bind(new THREE.Skeleton([bone]), new THREE.Matrix4());
  const template = new THREE.Group().add(bone, mesh);
  const go = new THREE.AnimationClip('go', 1, [
    new THREE.VectorKeyframeTrack('root.position', [0, 1], [0, 0, 0, 1, 0, 0]),
  ]);
  return { clips: new Map([['go', go]]), instantiate: () => clone(template), dispose: vi.fn() };
}

function spawn(
  body: Record<string, unknown> = {}, kp: Record<string, unknown> = {},
  opts: Record<string, unknown> = {}, model = createModel(), elementProps = {},
) {
  const full = {
    kind: 'model', model_path: 'a\\a.smd', model_act_name: 'go', loops: 1,
    alpha_cmp: false, write_z: false, ...body,
  } as any;
  const element = { ...minimalParticleElement(), tex_file: '', body: full, key_point_set: { start_time: 0, keypoints: [{
    time_span: -1, interpolate_mode: 0, color: 0xffffffff, position: [0, 0, 0], scale: 1,
    direction: [0, 0, 0, 1], rad_2d: 0, controllers: [], ...kp,
  }] }, ...elementProps };
  const runtime = spawnElementRuntime(full, minimalSpawnOpts(THREE, {
    element, pkg: pkgFrom([PATH]), preloadedModels: new Map([[PATH, model]]), ...opts,
  }));
  let mesh!: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  runtime.root.traverse((o: any) => { if (o.isSkinnedMesh) mesh = o; });
  return { runtime, mesh, boneX: () => mesh.skeleton.bones[0].position.x };
}

describe('model elements', () => {
  it('plays the action once and holds its last frame', () => {
    const { runtime, boneX } = spawn();
    runtime.tick(0.5);
    expect(boneX()).toBeCloseTo(0.5);
    runtime.tick(2);
    expect(boneX()).toBeCloseTo(1);
  });

  it('repeats an endless action at the speed of the GFX', () => {
    const { runtime, boneX } = spawn({ loops: -1 }, {}, { gfxSpeed: 0.5 });
    runtime.tick(2.5);
    expect(boneX()).toBeCloseTo(0.25);
  });

  it('stays at rest without an action', () => {
    const { runtime, boneX } = spawn({ model_act_name: '' });
    runtime.tick(0.5);
    expect(boneX()).toBe(0);
  });

  it('takes color, opacity and scale from the keypoint', () => {
    const { runtime, mesh } = spawn({}, { color: 0x80ff8000, scale: 2 }, { alpha: { value: 0.5 } });
    runtime.tick(0.1);
    expect(mesh.material.color.toArray()).toEqual([1, 128 / 255, 0]);
    expect(mesh.material.opacity).toBeCloseTo(0.25, 2);
    expect(mesh.getWorldScale(new THREE.Vector3()).x).toBeCloseTo(2);
  });

  it('applies the depth and alpha options of the element', () => {
    expect(spawn().mesh.material).toMatchObject({ depthWrite: false, alphaTest: 0 });
    const { material } = spawn({ alpha_cmp: true, write_z: true }).mesh;
    expect(material.depthWrite).toBe(true);
    expect(material.alphaTest).toBeCloseTo(0.33, 2);
  });

  it('animates copies of one model independently and leaves it to its owner', () => {
    const model = createModel();
    const a = spawn({}, {}, {}, model), b = spawn({}, {}, {}, model);
    a.runtime.tick(0.5);
    expect(a.boneX()).toBeCloseTo(0.5);
    expect(b.boneX()).toBe(0);
    expect(a.mesh.geometry).toBe(b.mesh.geometry);
    const freed = vi.fn();
    a.mesh.geometry.addEventListener('dispose', freed);
    a.runtime.dispose();
    expect(freed).not.toHaveBeenCalled();
    expect(model.dispose).not.toHaveBeenCalled();
  });

  it('draws a mesh without a texture without the custom pixel shader', () => {
    const { runtime, mesh } = spawn({}, {}, {
      pkg: pkgFrom([PATH, 'gfx/textures/mask.dds']),
      preloadedTextures: new Map([['gfx/textures/mask.dds', new THREE.Texture()]]),
    }, createModel(null), { pixel_shader: { path: '流动.sdr', texture: 'mask.dds', consts: [] } });
    runtime.tick(0.1);
    expect(mesh.material.map).toBeNull();
    runtime.dispose();
  });

  it('draws nothing when the model is missing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { runtime } = spawn({}, {}, { preloadedModels: new Map() });
    expect(runtime.root.children).toHaveLength(0);
    warn.mockRestore();
  });
});
