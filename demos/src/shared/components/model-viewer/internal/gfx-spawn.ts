import type * as ThreeModule from 'three';
import type { PackageView } from '@shared/package';
import type { AutoangelModule } from '../../../../types/autoangel';
import type { AnimEvent } from './event-map';
import type { SkeletonBuildResult } from './animated-assets';
import { atSpeed, type GfxLike, type IsRenderable } from '../../gfx-runtime/duration';
import type { GfxElementRuntime, PreloadedTexture } from '../../gfx-runtime/types';
import type { ElementBody } from '../../gfx/types';
import { spawnElementRuntime, computeElementDurationSec, isRenderableKind } from '../../gfx-runtime/registry';
import { createGfxEventScheduler } from '../../gfx-runtime/scheduler';
import { disposePreloadedTextures, preloadGfxGraph } from '../../gfx-runtime/preload';
import { createNoopRuntime } from '../../gfx-runtime/noop';
import { attachToHook } from '../../gfx-runtime/hook';
import { ENGINE_PATH_PREFIXES } from '../../gfx/util/resolveEnginePath';

export interface SpawnFromPreloadedOptions {
  three: typeof ThreeModule;
  pkg: PackageView;
  /** `null` skel → all hook lookups miss → events attach to `sceneRoot`. */
  skel: Pick<SkeletonBuildResult, 'hooksByName' | 'bonesByName'> | null;
  sceneRoot: any;
  camera: any;
  preloadedGfx: Map<string, GfxLike>;
  preloadedTextures: Map<string, PreloadedTexture>;
  isRenderable: IsRenderable;
  kindFilter: (kind: ElementBody['kind']) => boolean;
  /** Resolve `event → { fx, resolved }`. ECM hover does
   *  `preloadedGfx.get(resolveGfxPath(ev.filePath))`; SMD viewer uses a
   *  prebuilt `Map<AnimEvent, ScheduledEffect>`. Return `null` for noop. */
  lookupEffect: (ev: AnimEvent) => { fx: GfxLike; resolved: string } | null;
  /** Late-bound: the scheduler doesn't exist yet at factory call time
   *  (chicken-and-egg with `createGfxEventScheduler({ spawn })`), so the
   *  caller closes over `localScheduler` after constructing it. */
  attachRuntime: (rt: GfxElementRuntime) => void;
}

export function createSpawnFromPreloaded(
  opts: SpawnFromPreloadedOptions,
): (ev: AnimEvent) => GfxElementRuntime {
  const {
    three: THREE, pkg, skel, sceneRoot, camera, preloadedGfx, preloadedTextures,
    isRenderable, kindFilter, lookupEffect, attachRuntime,
  } = opts;

  const resolveGfxPath = (p: string) => pkg.resolveEngine(p, ENGINE_PATH_PREFIXES.gfx);
  const findAttachPoint = (name: string) => {
    if (!name) return undefined;
    return skel?.hooksByName.get(name) ?? skel?.bonesByName.get(name);
  };

  return (ev) => {
    const lookup = lookupEffect(ev);
    if (!lookup) return createNoopRuntime(THREE);
    const { fx, resolved } = lookup;
    const visiting = new Set<string>([resolved]);
    const durCtx = {
      resolve: (p: string) => preloadedGfx.get(resolveGfxPath(p) ?? '') ?? null,
      visiting,
      isRenderable,
    };
    const gfxSpeed = ev.gfxSpeed * (fx.play_speed ?? 1);
    for (const el of fx.elements) {
      const rt = spawnElementRuntime(el.body, {
        three: THREE,
        // Engine CalcActualScale: the file's own scale times the event's.
        gfxScale: ev.gfxScale * (fx.default_scale ?? 1),
        gfxSpeed,
        alpha: { value: fx.default_alpha ?? 1 },
        timeSpanSec: ev.timeSpan > 0 ? ev.timeSpan / 1000
          : atSpeed(computeElementDurationSec(el, durCtx), gfxSpeed),
        pkg,
        element: el,
        siblings: fx.elements,
        visiting,
        kindFilter,
        preloadedGfx,
        preloadedTextures,
        camera,
      });
      attachToHook(rt.root, {
        hookName: ev.hookName,
        hookOffset: ev.hookOffset,
        hookYaw: ev.hookYaw,
        hookPitch: ev.hookPitch,
        hookRot: ev.hookRot,
        bindParent: ev.bindParent,
      }, findAttachPoint, sceneRoot);
      attachRuntime(rt);
    }
    return createNoopRuntime(THREE);
  };
}

/** Running persistent GFX (ECM CoGfx) for one model instance. */
export interface PersistentGfx {
  /** Advance every runtime by `dtSec`. */
  tick(dtSec: number): void;
  /** Number of live runtimes; 0 once every finite element has finished. */
  activeCount(): number;
  /** Test hook: number of CoGfx events spawned. */
  eventsFired(): number;
  /** Diagnostics: snapshot of live runtimes. */
  activeRuntimes(): readonly GfxElementRuntime[];
  /** Remove every runtime from the scene and free preloaded textures. */
  dispose(): void;
}

export interface StartPersistentGfxOptions {
  three: typeof ThreeModule;
  wasm: AutoangelModule;
  pkg: PackageView;
  skel: Pick<SkeletonBuildResult, 'hooksByName' | 'bonesByName'> | null;
  sceneRoot: any;
  camera: any;
  events: AnimEvent[];
  kindFilter: (kind: ElementBody['kind']) => boolean;
}

/**
 * Preload and spawn ECM CoGfx: effects that live as long as the model, not
 * tied to any clip. All events fire once, right away; the engine doesn't
 * restart them, so finite elements simply end while hold-forever ones stay.
 */
export async function startPersistentGfx(opts: StartPersistentGfxOptions): Promise<PersistentGfx> {
  const { three, wasm, pkg, skel, sceneRoot, camera, events, kindFilter } = opts;
  const resolveGfxPath = (p: string) => pkg.resolveEngine(p, ENGINE_PATH_PREFIXES.gfx);
  const seeds = events
    .map((ev) => resolveGfxPath(ev.filePath))
    .filter((p): p is string => p != null);
  const { preloadedGfx, preloadedTextures } = await preloadGfxGraph({ wasm, pkg, seeds }) as {
    preloadedGfx: Map<string, GfxLike>;
    preloadedTextures: Map<string, PreloadedTexture>;
  };

  const scheduler = createGfxEventScheduler({
    events,
    bones: [],
    sceneRoot,
    spawn: createSpawnFromPreloaded({
      three, pkg, skel, sceneRoot, camera, preloadedGfx, preloadedTextures,
      isRenderable: (kind) => kindFilter(kind) && isRenderableKind(kind),
      kindFilter,
      lookupEffect: (ev) => {
        const resolved = resolveGfxPath(ev.filePath);
        const fx = resolved ? preloadedGfx.get(resolved) : null;
        return fx && resolved ? { fx, resolved } : null;
      },
      attachRuntime: (rt) => scheduler.attachRuntime(rt),
    }),
  });
  scheduler.tickToClipTime(Infinity);

  return {
    tick: (dt) => scheduler.tickRuntimes(dt),
    activeCount: () => scheduler._activeCount(),
    eventsFired: () => scheduler._eventsFired(),
    activeRuntimes: () => scheduler._activeRuntimes(),
    dispose: () => {
      scheduler.disposeAll();
      disposePreloadedTextures(preloadedTextures);
    },
  };
}
