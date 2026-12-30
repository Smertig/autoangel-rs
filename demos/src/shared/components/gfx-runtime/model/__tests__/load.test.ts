import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createPackageView } from '@shared/package';
import { normalizePath } from '@shared/util/path';
import { ensureThree } from '../../../model-viewer/internal/three';
import { preloadGfxGraph } from '../../preload';
import { loadModel } from '../load';

beforeAll(ensureThree);

const shift = (x: number) => new THREE.Matrix4().makeTranslation(x, 0, 0).toArray();
const FILES = ['gfx/models/a/a.smd', 'gfx/models/a/a.bon', 'gfx/models/a/a.ski', 'gfx/models/a/go.stck', 'gfx/models/a/tcks_a/go.stck'];

async function preload(smd: Record<string, unknown>, actions: string[], cancelled = false, overrides = {}) {
  const read: string[] = [];
  const known = new Map(FILES.map((f) => [normalizePath(f), f]));
  const pkg = createPackageView({
    getData: async (p) => { read.push(p); return new Uint8Array([1]); },
    resolve: (p) => known.get(normalizePath(p)) ?? null,
    list: () => [],
  });
  const wasm = {
    parseSmd: () => ({ skeleton_path: 'a.bon', skin_paths: ['a.ski'], actions: [], ...smd }),
    parseSkeleton: () => ({
      bones: [{ name: 'root', parent: -1, mat_bone_init: shift(0), mat_relative: shift(3) }], hooks: [],
    }),
    parseAnimation: () => ({ anim_fps: 30, anim_start: 0, anim_end: 30, bone_tracks: [{
      bone_id: 0, position: { keys: [0, 0, 0], frame_rate: 30 }, rotation: { keys: [], frame_rate: 30 },
    }] }),
    Skin: { parse: () => ({ textures: [], boneNames: [], skinMeshCount: 0, rigidMeshCount: 0, [Symbol.dispose]() {} }) },
    ...overrides,
  } as any;
  const extraElements = actions.map((model_act_name) => (
    { body: { kind: 'model', model_path: 'a\\a.smd', model_act_name } })) as any;
  const { preloadedModels } = await preloadGfxGraph({
    wasm, pkg, seeds: [], extraElements, cancelled: () => cancelled,
  });
  return { model: preloadedModels.get('gfx/models/a/a.smd'), read };
}

describe('preloading models', () => {
  const go = { name: 'go', start_frame: 0, end_frame: 30, tck_file: 'go.stck' };

  it('loads a shared model once with every action asked for', async () => {
    const { model, read } = await preload({ tcks_dir: 'tcks_a', actions: [go] }, ['go', '', 'go']);
    expect([...model!.clips.keys()]).toEqual(['go']);
    expect(read.filter((p) => p.endsWith('.smd'))).toHaveLength(1);
    expect(read).toContain('gfx/models/a/tcks_a/go.stck');
  });

  it('finds tracks next to a model without a track directory', async () => {
    const { read } = await preload({ actions: [go] }, ['go']);
    expect(read).toContain('gfx/models/a/go.stck');
  });

  it('keeps a model whose action is missing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { model } = await preload({}, ['nope']);
    expect(model!.clips.size).toBe(0);
    warn.mockRestore();
  });

  it('keeps a model whose track file is broken', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { model } = await preload({ actions: [go] }, ['go'], false, {
      parseAnimation: () => { throw new Error('broken'); },
    });
    expect(model!.clips.size).toBe(0);
    warn.mockRestore();
  });

  it('rests the bones where the engine does', async () => {
    const { model } = await preload({}, ['']);
    expect(model!.instantiate().getObjectByName('root')!.position.x).toBe(3);
  });

  it('applies the bone scales of an ECM file at rest and in actions', async () => {
    const pkg = createPackageView({
      getData: async () => new Uint8Array([1]), resolve: (p) => normalizePath(p), list: () => [],
    });
    const bones = [
      { name: 'root', parent: -1, mat_bone_init: shift(0), mat_relative: shift(3) },
      { name: 'arm', parent: 0, mat_bone_init: shift(0), mat_relative: shift(4) },
    ];
    const wasm = {
      parseSmd: () => ({ skeleton_path: 'a.bon', skin_paths: ['a.ski'], actions: [go] }),
      parseSkeleton: () => ({ bones, hooks: [] }),
      parseAnimation: () => ({ anim_fps: 30, anim_start: 0, anim_end: 30, bone_tracks: [{
        bone_id: 1, position: { keys: [5, 0, 0], frame_rate: 30 }, rotation: { keys: [], frame_rate: 30 },
      }] }),
      Skin: { parse: () => ({ textures: [], boneNames: [], skinMeshCount: 0, rigidMeshCount: 0, [Symbol.dispose]() {} }) },
    } as any;
    const SCALE_LOCAL = 2;
    const model = (await loadModel(wasm, pkg, 'models/a/a.smd', ['go'], {
      path: 'models/a/a.ecm', additionalSkins: [],
      boneScales: {
        entries: [{ boneIndex: 0, scale: [2, 2, 2], scaleType: SCALE_LOCAL }], isNew: false, baseBone: undefined,
      },
    }))!;
    const [root, arm] = ['root', 'arm'].map((name) => model.instantiate().getObjectByName(name)!);
    expect([root.position.x, arm.position.x]).toEqual([3, 8]);
    expect([...model.clips.get('go')!.tracks[0].values]).toEqual([10, 0, 0]);
  });

  it('stores nothing after a cancel', async () => {
    expect((await preload({}, [''], true)).model).toBeUndefined();
  });
});
