import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { preloadGfxGraph, type PreloadResult } from '@shared/components/gfx-runtime/preload';
import { minimalParticleElement } from '@shared/components/gfx-runtime/__tests__/_fixtures';
import { createPackageView } from '@shared/package';
import { normalizePath } from '@shared/util/path';
import type { AutoangelModule } from '../../types/autoangel';
import { Effects } from '../effects';
import { GameSpace } from '../game-space';
import type { EffectPlace } from '../worker-protocol';

vi.mock('@shared/components/gfx-runtime/preload', async (original) => ({
  ...(await original<typeof import('@shared/components/gfx-runtime/preload')>()),
  preloadGfxGraph: vi.fn(),
}));

const PATH = 'gfx/fire.gfx';
const TEXTURE = 'gfx/textures/test.dds';
const pkg = createPackageView({
  getData: () => Promise.reject(new Error('nothing is read here')),
  resolve: (path) => [PATH, TEXTURE].find((file) => file === normalizePath(path)) ?? null,
  list: () => [],
});
const place = (...pos: [number, number, number]): EffectPlace => ({
  id: pos[0], pos, dir: [0, 0, 1], up: [0, 1, 0], scale: 1, speed: 1, alpha: 1,
});
const settle = () => new Promise((resolve) => setTimeout(resolve));

/** What loading of the file gives. */
function assetsWith(texture: { dispose: () => void }, element: Record<string, unknown> = {}): PreloadResult {
  return {
    preloadedGfx: new Map([[PATH, {
      version: 103, default_scale: 1, play_speed: 1, default_alpha: 1, fade_by_dist: 0,
      aabb_min: [-1, -1, -1], aabb_max: [1, 1, 1], use_aabb: 1,
      elements: [{ ...minimalParticleElement(), render_layer: 0, ...element }],
    }]]),
    preloadedTextures: new Map([[TEXTURE, texture]]),
    preloadedModels: new Map(),
  };
}

/** Effects of one file, seen from the origin towards the game's +Z. */
function setup(places: EffectPlace[], { element = {}, path = 'Fire.gfx', time = 2 } = {}) {
  const texture = { dispose: vi.fn() };
  vi.mocked(preloadGfxGraph).mockResolvedValue(assetsWith(texture, element));
  const space = new GameSpace(THREE);
  const night = { value: 0 };
  const effects = new Effects(THREE, {
    space, night, kinds: [{ path, time, places }], wasm: {} as AutoangelModule, pkg, onChange: () => {},
  });
  const camera = new THREE.PerspectiveCamera(48, 1, 1, 1000);
  const drawn: Array<[THREE.Scene, THREE.Camera]> = [];
  const renderer = {
    autoClear: true, render: (scene: THREE.Scene, eye: THREE.Camera) => { drawn.push([scene, eye]); },
  } as unknown as THREE.WebGLRenderer;
  /** Particles on the screen, in normalized coordinates, after `seconds`. */
  const play = (seconds = 1) => {
    space.look(camera);
    for (let t = 0; t < seconds; t += 0.1) effects.update(0.1);
    drawn.length = 0;
    space.render(renderer);
    if (drawn.length === 0) return [];
    const [[scene, eye]] = drawn;
    const found: number[][] = [];
    scene.traverseVisible((object) => {
      const mesh = object as THREE.InstancedMesh;
      if (!mesh.isInstancedMesh || !mesh.layers.test(eye.layers)) return;
      for (let i = 0; i < mesh.count; i++) {
        const matrix = new THREE.Matrix4();
        mesh.getMatrixAt(i, matrix);
        found.push(new THREE.Vector3().setFromMatrixPosition(matrix.premultiply(mesh.matrixWorld)).project(eye).toArray());
      }
    });
    return found;
  };
  return { effects, camera, texture, night, play };
}

describe('Effects', () => {
  beforeEach(() => { vi.mocked(preloadGfxGraph).mockReset(); });

  it('shows effects where the camera of the map sees their places', async () => {
    const { effects, camera, play } = setup([place(5, 0, 20), place(5, 0, -20)]);
    play();
    expect(effects.pending).toBe(1);
    await settle();
    const seen = play();
    expect(effects.active).toBe(true);
    expect(seen.length).toBeGreaterThan(0);
    // The map mirrors Z.
    const [x, y] = new THREE.Vector3(5, 0, -20).project(camera).toArray();
    for (const [px, py] of seen) {
      expect(px).toBeCloseTo(x, 2);
      expect(py).toBeCloseTo(y, 2);
    }
    expect(preloadGfxGraph).toHaveBeenCalledTimes(1);
  });

  it('moves effects that play, and stops those that are gone', async () => {
    const { effects, camera, play } = setup([place(5, 0, 20), place(-5, 0, 20)]);
    play();
    await settle();
    const count = play().length;
    const show = (places: EffectPlace[]) => effects.setKinds([{ path: 'Fire.gfx', time: 2, places }]);
    show([{ ...place(5, 0, 20), pos: [0, 0, 20] }]);
    // It would fade in and have no particles yet if it had started anew.
    const seen = play(0.1);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.length).toBeLessThan(count);
    const [x] = new THREE.Vector3(0, 0, -20).project(camera).toArray();
    for (const [px] of seen) expect(px).toBeCloseTo(x, 2);
    show([]);
    expect(play()).toEqual([]);
    expect(effects.active).toBe(false);
  });

  it('rests while no effect is in view or near enough for its size', async () => {
    const { effects, camera, play } = setup([place(0, 0, 200)]);
    play();
    await settle();
    expect(play()).toEqual([]);
    expect(effects.active).toBe(false);
    camera.position.z = -150;
    expect(play().length).toBeGreaterThan(0);
    camera.rotation.y = Math.PI;
    play();
    expect(effects.active).toBe(false);
  });

  it('frees the file after the camera has left', async () => {
    const { effects, camera, texture, play } = setup([place(0, 0, 20)]);
    play();
    await settle();
    play();
    expect(texture.dispose).not.toHaveBeenCalled();
    camera.position.x = 1000;
    expect(play()).toEqual([]);
    expect(texture.dispose).toHaveBeenCalledTimes(1);
    expect(effects.active).toBe(false);
  });

  it.each([['first', [0, 1]], ['last', [1, 0]]])(
    'keeps only what it loads for the last visit when the earlier load ends %s', async (_, order) => {
      const { effects, camera, play } = setup([place(0, 0, 20)]);
      const textures = [{ dispose: vi.fn() }, { dispose: vi.fn() }];
      const finish: Array<(assets: PreloadResult) => void> = [];
      vi.mocked(preloadGfxGraph).mockImplementation(() => new Promise((resolve) => { finish.push(resolve); }));
      const visit = (x: number) => { camera.position.x = x; play(); };
      visit(0);
      visit(1000);
      visit(0);
      for (const i of order) {
        finish[i](assetsWith(textures[i]));
        await settle();
        play();
      }
      expect(effects.active).toBe(true);
      expect(textures[0].dispose).toHaveBeenCalledTimes(1);
      expect(textures[1].dispose).not.toHaveBeenCalled();
      visit(1000);
      for (const { dispose } of textures) expect(dispose).toHaveBeenCalledTimes(1);
    },
  );

  it.each([['day', 0, 0.4, 0.6], ['night', 1, 0.6, 0.4]])(
    'plays effects of the %s only in its half of the change', async (_, time, on, off) => {
      const { texture, night, play } = setup([place(0, 0, 20)], { time });
      night.value = off;
      play(4);
      await settle();
      vi.mocked(preloadGfxGraph).mockClear();
      expect(play()).toEqual([]);
      expect(preloadGfxGraph).not.toHaveBeenCalled();
      night.value = on;
      play();
      await settle();
      expect(play().length).toBeGreaterThan(0);
      texture.dispose.mockClear();
      night.value = off;
      // It fades out first.
      expect(play(0.5).length).toBeGreaterThan(0);
      expect(play(3)).toEqual([]);
      expect(texture.dispose).toHaveBeenCalledTimes(1);
    },
  );

  it('leaves out a file that the archives lack', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { effects, play } = setup([place(0, 0, 20)], { path: 'lost.gfx' });
    play();
    await settle();
    play();
    expect(preloadGfxGraph).not.toHaveBeenCalled();
    expect([effects.pending, effects.active]).toEqual([0, false]);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('does not play an effect that has nothing to show', async () => {
    const { effects, play } = setup([place(0, 0, 20)], { element: { tex_file: '' } });
    play();
    await settle();
    play();
    expect(effects.active).toBe(false);
  });
});
