import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadModel } from '@shared/components/gfx-runtime/model/load';
import { preloadGfxGraph } from '@shared/components/gfx-runtime/preload';
import { minimalParticleElement } from '@shared/components/gfx-runtime/__tests__/_fixtures';
import { createPackageView } from '@shared/package';
import { normalizePath } from '@shared/util/path';
import type { AutoangelModule } from '../../types/autoangel';
import { Daylight } from '../zones';
import { GameSpace } from '../game-space';
import { Models } from '../models';
import type { ModelPlace } from '../worker-protocol';

vi.mock('@shared/components/gfx-runtime/model/load', () => ({ loadModel: vi.fn() }));
vi.mock('@shared/components/gfx-runtime/preload', async (original) => ({
  ...(await original<typeof import('@shared/components/gfx-runtime/preload')>()),
  preloadGfxGraph: vi.fn(),
}));

const FILES = ['models/horse.ecm', 'gfx/fire.gfx', 'gfx/textures/test.dds'];
const pkg = createPackageView({
  getData: async () => new Uint8Array(1),
  resolve: (path) => FILES.find((file) => file === normalizePath(path)) ?? null,
  list: () => [],
});
const settle = () => new Promise((resolve) => setTimeout(resolve));
const place = (...pos: [number, number, number]): ModelPlace => ({ id: pos[0], pos, dir: [0, 0, 1], up: [0, 1, 0], scale: 1 });
const event = (start_time: number, time_span = -1) => ({
  event_type: 100, fx_file_path: 'fire.gfx', start_time, time_span, once: false,
  hook_name: 'bone', hook_offset: [0, 0, 0], hook_yaw: 0, hook_pitch: 0, hook_rot: 0, bind_parent: true,
});

/** Particles that never end. */
const fire = { elements: [{ ...minimalParticleElement(), key_point_set: { start_time: 0, keypoints: [{
  interpolate_mode: 0, time_span: -1, position: [0, 0, 0], color: 0xffffffff, scale: 1,
  direction: [0, 0, 0, 1], rad_2d: 0, controllers: [],
}] } }] };

interface Action {
  name: string;
  loops?: number;
  clips: Array<[name: string, loops: number]>;
  events?: ReturnType<typeof event>[];
}

/** Models of one file that asks for the action `walk`, seen from the origin towards the game's +Z. */
function setup(places: ModelPlace[], { actions = [] as Action[], coGfx = [] as ReturnType<typeof event>[] } = {}) {
  const disposeTexture = vi.fn();
  vi.mocked(preloadGfxGraph).mockResolvedValue({
    preloadedGfx: new Map([['gfx/fire.gfx', fire]]),
    preloadedTextures: new Map([['gfx/textures/test.dds', { dispose: disposeTexture }]]),
    preloadedModels: new Map(),
  });
  const bone = new THREE.Bone();
  bone.name = 'bone';
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(12), 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
  const source = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardMaterial());
  source.bind(new THREE.Skeleton([bone]), new THREE.Matrix4());
  source.frustumCulled = false;
  const template = new THREE.Group().add(bone, source);
  const dispose = vi.fn();
  // Every clip lasts a second and moves the bone along its own axis.
  const clips = ['x', 'y'].map((name, k) => [name, new THREE.AnimationClip(name, 1, [
    new THREE.VectorKeyframeTrack('bone.position', [0, 1], [0, 0, 0, k === 0 ? 1 : 0, k === 1 ? 1 : 0, 0]),
  ])] as const);
  vi.mocked(loadModel).mockResolvedValue({ clips: new Map(clips), instantiate: () => clone(template), dispose });
  const ecm = {
    skinModelPath: 'horse.smd', additionalSkins: [], boneScaleCount: 0,
    coGfxCount: coGfx.length, getCoGfx: (i: number) => coGfx[i],
    combineActionCount: actions.length,
    combineActionName: (i: number) => actions[i].name,
    combineActionLoopCount: (i: number) => actions[i].loops ?? 1,
    combineActionBaseActionCount: (i: number) => actions[i].clips.length,
    combineActionBaseActionName: (i: number, k: number) => actions[i].clips[k][0],
    combineActionBaseActionLoopCount: (i: number, k: number) => actions[i].clips[k][1],
    combineActionEventCount: (i: number) => actions[i].events?.length ?? 0,
    getEvent: (i: number, k: number) => actions[i].events![k],
    [Symbol.dispose]() {},
  };
  const [scene, space] = [new THREE.Scene(), new GameSpace(THREE)];
  const models = new Models(THREE, {
    scene, space, light: new Daylight(THREE, []).uniforms, pkg, onChange: () => {},
    kinds: [{ path: 'models/horse.ecm', action: 'walk', places }],
    wasm: { EcmModel: { parse: () => ecm } } as unknown as AutoangelModule,
  });
  const camera = new THREE.PerspectiveCamera(48, 1, 1, 1000);
  const play = (seconds: number) => {
    space.look(camera);
    for (let left = seconds; left > 1e-6; left -= 0.05) models.update(0.05);
  };
  const meshes = () => {
    scene.updateMatrixWorld();
    return scene.children[0].children as THREE.SkinnedMesh[];
  };
  /** Where the first vertex of every model is on the map. */
  const seen = () => meshes().map((mesh) => {
    return mesh.localToWorld(mesh.getVertexPosition(0, new THREE.Vector3())).toArray().map((v) => +v.toFixed(3) + 0);
  });
  const effects = () => {
    let count = 0;
    space.scene.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) count++; });
    return count;
  };
  return { models, camera, play, meshes, seen, effects, dispose, disposeTexture };
}

describe('Models', () => {
  beforeEach(() => { vi.spyOn(Math, 'random').mockReturnValue(0); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('turns models as the map does, with their front sides outwards', async () => {
    const { play, meshes, seen } = setup([place(5, 0, 20), { id: -5, pos: [-5, 0, 20], dir: [1, 0, 0], up: [0, 1, 0], scale: 1 }], {
      actions: [{ name: 'walk', clips: [['x', -1]] }],
    });
    play(0.05);
    await settle();
    play(0.5);
    // The first one walks along X, the second one looks along X and walks along -Z, which the map negates.
    expect(seen()).toEqual([[5.5, 0, -20], [-5, 0, -19.5]]);
    // three draws the triangles of such meshes in the opposite order.
    for (const mesh of meshes()) expect(mesh.matrixWorld.determinant()).toBeLessThan(0);
  });

  it('plays the default action when the model lacks the one of the map', async () => {
    const { models, play, seen } = setup([place(0, 0, 20)], {
      actions: [{ name: 'run', clips: [['x', -1]] }, { name: '休闲', clips: [['y', 1]] }],
    });
    play(0.05);
    await settle();
    play(0.5);
    expect(seen()).toEqual([[0, 0.5, -20]]);
    expect(models.active).toBe(true);
    play(2);
    expect(seen()).toEqual([[0, 1, -20]]);
    expect(models.active).toBe(false);
  });

  it('shows a model without actions and rests', async () => {
    const { models, play, seen } = setup([place(0, 0, 20)]);
    play(0.05);
    expect(models.pending).toBe(1);
    await settle();
    play(0.1);
    expect(seen()).toEqual([[0, 0, -20]]);
    expect(models.active).toBe(false);
  });

  it('starts effects of an action again only when the whole action does', async () => {
    const { play, effects } = setup([place(0, 0, 20)], {
      actions: [{ name: 'walk', loops: -1, clips: [['x', 1], ['y', 2]], events: [event(500)] }],
    });
    play(0.05);
    await settle();
    play(0.4);
    expect(effects()).toBe(0);
    play(0.2);
    expect(effects()).toBe(1);
    play(2);
    expect(effects()).toBe(1);
    play(0.6);
    expect(effects()).toBe(0);
    play(0.5);
    expect(effects()).toBe(1);
  });

  it('repeats an effect at the start of a repeated clip', async () => {
    const { play, effects } = setup([place(0, 0, 20)], {
      actions: [{ name: 'walk', clips: [['x', 1], ['y', -1]], events: [event(1000, 300)] }],
    });
    play(0.05);
    await settle();
    play(0.9);
    for (let loop = 0; loop < 3; loop++) {
      expect(effects()).toBe(0);
      play(0.2);
      expect(effects()).toBe(1);
      play(0.8);
    }
  });

  it('starts late effects at the end of a step and of the action', async () => {
    const { play, effects } = setup([place(0, 0, 20)], {
      actions: [{ name: 'walk', clips: [['x', 1], ['y', 1]], events: [event(990, 300), event(1990)] }],
    });
    play(0.05);
    await settle();
    play(1.1);
    expect(effects()).toBe(1);
    play(0.5);
    expect(effects()).toBe(0);
    play(1);
    expect(effects()).toBe(1);
  });

  it('loses effects that a frame steps over at the end of a loop, as the game does', async () => {
    const { play, effects } = setup([place(0, 0, 20)], {
      actions: [{ name: 'walk', clips: [['x', -1]], events: [event(990)] }],
    });
    play(0.05);
    await settle();
    play(1.1);
    expect(effects()).toBe(0);
  });

  it('starts an effect once after a long pause', async () => {
    const { models, play, effects } = setup([place(0, 0, 20)], {
      actions: [{ name: 'walk', loops: -1, clips: [['x', 3]], events: [event(100)] }],
    });
    play(0.05);
    await settle();
    models.update(3600);
    expect(effects()).toBe(1);
    models.update(3600);
    expect(effects()).toBe(1);
  });

  it.each([
    ['the model is missing', () => vi.mocked(loadModel).mockResolvedValue(null), [0, 1]],
    ['the model fails', () => vi.mocked(loadModel).mockRejectedValue(new Error('broken')), [0, 1]],
    ['effects fail', () => vi.mocked(preloadGfxGraph).mockRejectedValue(new Error('broken')), [1, 0]],
    ['the size is unknown', () => vi.spyOn(THREE.Box3.prototype, 'union').mockImplementation(() => {
      throw new Error('broken');
    }), [1, 1]],
  ])('frees what has loaded when %s', async (_, spoil, freed) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { models, play, dispose, disposeTexture } = setup([place(0, 0, 20)]);
    spoil();
    play(0.05);
    await settle();
    play(0.05);
    expect(warn).toHaveBeenCalledTimes(1);
    expect([models.pending, models.active]).toEqual([0, false]);
    expect([dispose, disposeTexture].map(({ mock }) => mock.calls.length)).toEqual(freed);
  });

  it('keeps playing effects of a model that stands still', async () => {
    const { models, play, effects } = setup([place(0, 0, 20)], { coGfx: [event(0)] });
    play(0.05);
    await settle();
    play(0.2);
    expect(effects()).toBe(1);
    expect(models.active).toBe(true);
  });

  it('rests while no model is in view and frees the file after the camera has left', async () => {
    const { models, camera, play, seen, effects, dispose } = setup([place(0, 0, 20)], {
      actions: [{ name: 'walk', clips: [['x', -1]] }], coGfx: [event(0)],
    });
    play(0.05);
    await settle();
    play(0.1);
    camera.rotation.y = Math.PI;
    play(0.1);
    expect([seen(), effects(), models.active]).toEqual([[], 0, false]);
    expect(dispose).not.toHaveBeenCalled();
    camera.position.x = 1000;
    play(0.1);
    expect(dispose).toHaveBeenCalledTimes(1);
  });

  it('goes on playing models that move or stay when the map changes', async () => {
    const { models, play, seen } = setup([place(5, 0, 20), place(-5, 0, 20)], {
      actions: [{ name: 'walk', clips: [['x', -1]] }],
    });
    const show = (places: ModelPlace[]) => models.setKinds([{ path: 'models/horse.ecm', action: 'walk', places }]);
    // Changes made while the file loads count too.
    play(0.05);
    show([place(5, 0, 20), place(-5, 0, 20), place(0, 0, 30)]);
    await settle();
    play(0.5);
    expect(seen()).toEqual([[5.5, 0, -20], [-4.5, 0, -20], [0.5, 0, -30]]);
    expect(models.box(5)!.containsPoint(new THREE.Vector3(5.5, 0.5, 20))).toBe(true);

    show([{ ...place(5, 0, 20), pos: [3, 0, 25] }, place(-5, 0, 20)]);
    play(0.05);
    expect(seen()).toEqual([[3.55, 0, -25], [-4.45, 0, -20]]);
    expect([models.box(5)!.min.x, models.box(0)]).toEqual([expect.closeTo(3, 5), null]);
    models.setKinds([]);
    play(0.05);
    expect(seen()).toEqual([]);
  });

  it('finds the model on a ray where it is now', async () => {
    const { models, play, meshes } = setup([place(0, 0, 20), place(1, 0, 30)], {
      actions: [{ name: 'walk', clips: [['x', -1]] }],
    });
    play(0.05);
    await settle();
    play(0.5);
    meshes();
    // From the side that the triangles face.
    const at = (x: number) => models.pick(new THREE.Raycaster(new THREE.Vector3(x, 0.2, -50), new THREE.Vector3(0, 0, 1)));
    expect([at(0.6), at(1.7), at(5)]).toEqual([{ id: 0, distance: 30 }, { id: 1, distance: 20 }, null]);
  });
});
