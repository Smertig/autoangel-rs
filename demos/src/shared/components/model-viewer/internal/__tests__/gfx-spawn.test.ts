import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createSpawnFromPreloaded } from '../gfx-spawn';
import type { AnimEvent } from '../event-map';
import type { GfxElementRuntime } from '../../../gfx-runtime/types';
import type { GfxLike } from '../../../gfx-runtime/duration';
import { minimalParticleElement, minimalSpawnOpts } from '../../../gfx-runtime/__tests__/_fixtures';

function spawnEffect(fx: GfxLike, event: Partial<AnimEvent>): GfxElementRuntime[] {
  const { pkg, preloadedTextures } = minimalSpawnOpts(THREE);
  const runtimes: GfxElementRuntime[] = [];
  const spawn = createSpawnFromPreloaded({
    three: THREE, pkg, skel: null, sceneRoot: new THREE.Group(), camera: null,
    preloaded: { preloadedGfx: new Map(), preloadedTextures, preloadedModels: new Map() },
    isRenderable: () => true, kindFilter: () => true,
    lookupEffect: () => ({ fx, resolved: 'gfx/a.gfx' }),
    attachRuntime: (rt) => runtimes.push(rt),
  });
  spawn({
    filePath: 'a.gfx', gfxScale: 1, gfxSpeed: 1, gfxAlpha: 1, timeSpan: 0,
    hookName: '', hookOffset: [0, 0, 0], hookYaw: 0, hookPitch: 0, hookRot: 0, bindParent: true,
    ...event,
  } as unknown as AnimEvent);
  return runtimes;
}

describe('createSpawnFromPreloaded', () => {
  it("scales an effect by its event and the GFX file's own default_scale", () => {
    const fx = { default_scale: 0.3, elements: [minimalParticleElement()] };
    const runtimes = spawnEffect(fx, { gfxScale: 0.5 });
    expect(runtimes).toHaveLength(1);
    expect(runtimes[0].root.getWorldScale(new THREE.Vector3()).x).toBeCloseTo(0.15);
  });

  it("draws an effect with the event's opacity times the GFX file's own default_alpha", () => {
    const [rt] = spawnEffect({ default_alpha: 0.6, elements: [minimalParticleElement()] }, { gfxAlpha: 0.5 });
    rt.tick(0.1);
    let opacity: number | undefined;
    rt.root.traverse((o: any) => { opacity ??= o.material?.uniforms?.uAlpha?.value; });
    expect(opacity).toBeCloseTo(0.3);
  });

  it("plays an effect at the event's speed times the GFX file's own play_speed", () => {
    const element = {
      ...minimalParticleElement(),
      key_point_set: {
        start_time: 0,
        keypoints: [{
          interpolate_mode: 0, time_span: 1000, position: [0, 0, 0], color: 0xffffffff, scale: 1,
          direction: [0, 0, 0, 1], rad_2d: 0,
          controllers: [{ start_time: 0, end_time: -1, body: { kind: 'move', dir: [1, 0, 0], vel: 1, acc: 0 } }],
        }],
      },
    } as unknown as GfxLike['elements'][number];
    // One second of effect time takes 1 / (0.5 * 0.4) = 5 real seconds.
    const [rt] = spawnEffect({ play_speed: 0.5, elements: [element] }, { gfxSpeed: 0.4 });
    rt.tick(4);
    expect(rt.finished!()).toBe(false);
    expect(rt.root.children[0].position.x).toBeCloseTo(0.8);
    rt.tick(1.1);
    expect(rt.finished!()).toBe(true);
  });
});
