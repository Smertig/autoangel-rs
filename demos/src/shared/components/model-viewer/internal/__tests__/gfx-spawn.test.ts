import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createSpawnFromPreloaded } from '../gfx-spawn';
import type { AnimEvent } from '../event-map';
import type { GfxElementRuntime } from '../../../gfx-runtime/types';
import { minimalParticleElement, minimalSpawnOpts } from '../../../gfx-runtime/__tests__/_fixtures';

describe('createSpawnFromPreloaded', () => {
  it("scales an effect by its event and the GFX file's own default_scale", () => {
    const { pkg, preloadedTextures } = minimalSpawnOpts(THREE);
    const runtimes: GfxElementRuntime[] = [];
    const spawn = createSpawnFromPreloaded({
      three: THREE, pkg, skel: null, sceneRoot: new THREE.Group(), camera: null,
      preloadedGfx: new Map(), preloadedTextures,
      isRenderable: () => true, kindFilter: () => true,
      lookupEffect: () => ({
        fx: { default_scale: 0.3, elements: [minimalParticleElement()] },
        resolved: 'gfx/a.gfx',
      }),
      attachRuntime: (rt) => runtimes.push(rt),
    });
    spawn({
      filePath: 'a.gfx', gfxScale: 0.5, gfxSpeed: 1, timeSpan: 0,
      hookName: '', hookOffset: [0, 0, 0], hookYaw: 0, hookPitch: 0, hookRot: 0, bindParent: true,
    } as unknown as AnimEvent);
    expect(runtimes).toHaveLength(1);
    expect(runtimes[0].root.getWorldScale(new THREE.Vector3()).x).toBeCloseTo(0.15);
  });
});
