import type * as ThreeModule from 'three';
import type { PackageView } from '@shared/package';
import type { AutoangelModule } from '../../../../types/autoangel';
import type { AnimEvent } from './event-map';
import type { SkeletonBuildResult } from './animated-assets';
import { atSpeed, type GfxLike } from '../../gfx-runtime/duration';
import type { GfxElementRuntime } from '../../gfx-runtime/types';
import type { ElementBody, ElementBodyKind } from '../../gfx/types';
import { spawnElementRuntime, computeElementDurationSec, isRenderableKind } from '../../gfx-runtime/registry';
import { createGfxEventScheduler, type GfxEventScheduler } from '../../gfx-runtime/scheduler';
import { disposePreloaded, preloadGfxGraph, type PreloadResult } from '../../gfx-runtime/preload';
import { createNoopRuntime } from '../../gfx-runtime/noop';
import { attachToHook } from '../../gfx-runtime/hook';
import { ENGINE_PATH_PREFIXES } from '../../gfx/util/resolveEnginePath';

export interface PreloadedSchedulerOptions {
  three: typeof ThreeModule;
  pkg: PackageView;
  /** `null` skel → all hook lookups miss → events attach to `sceneRoot`. */
  skel: Pick<SkeletonBuildResult, 'hooksByName' | 'bonesByName'> | null;
  sceneRoot: any;
  camera: any;
  /** Has the effects of all `events`; those it lacks are left out. */
  preloaded: PreloadResult;
  events: AnimEvent[];
  kindFilter: (kind: ElementBody['kind']) => boolean;
}

/** A scheduler that plays effects preloaded for `events` on a model. */
export function createPreloadedScheduler(opts: PreloadedSchedulerOptions): GfxEventScheduler {
  const { three: THREE, pkg, skel, sceneRoot, camera, preloaded, events, kindFilter } = opts;

  const resolveGfxPath = (p: string) => pkg.resolveEngine(p, ENGINE_PATH_PREFIXES.gfx);
  const findAttachPoint = (name: string) => {
    if (!name) return undefined;
    return skel?.hooksByName.get(name) ?? skel?.bonesByName.get(name);
  };

  const spawn = (ev: AnimEvent): GfxElementRuntime => {
    const resolved = resolveGfxPath(ev.filePath);
    const fx = resolved ? preloaded.preloadedGfx.get(resolved) as GfxLike | undefined : null;
    if (!fx || !resolved) return createNoopRuntime(THREE);
    const visiting = new Set<string>([resolved]);
    const durCtx = {
      resolve: (p: string) => preloaded.preloadedGfx.get(resolveGfxPath(p) ?? '') ?? null,
      visiting,
      isRenderable: (kind: ElementBodyKind) => kindFilter(kind) && isRenderableKind(kind),
    };
    const gfxSpeed = ev.gfxSpeed * (fx.play_speed ?? 1);
    for (const el of fx.elements) {
      const rt = spawnElementRuntime(el.body, {
        three: THREE,
        // Engine CalcActualScale: the file's own scale times the event's.
        gfxScale: ev.gfxScale * (fx.default_scale ?? 1),
        gfxSpeed,
        alpha: { value: ev.gfxAlpha * (fx.default_alpha ?? 1) },
        timeSpanSec: ev.timeSpan > 0 ? ev.timeSpan / 1000
          : atSpeed(computeElementDurationSec(el, durCtx), gfxSpeed),
        pkg,
        element: el,
        siblings: fx.elements,
        visiting,
        kindFilter,
        ...preloaded,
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
      scheduler.attachRuntime(rt);
    }
    return createNoopRuntime(THREE);
  };
  const scheduler = createGfxEventScheduler({ events, bones: [], sceneRoot, spawn });
  return scheduler;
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
  /** Remove every runtime from the scene and free preloaded assets. */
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
  const preloaded = await preloadGfxGraph({ wasm, pkg, seeds });

  const scheduler = createPreloadedScheduler({ three, pkg, skel, sceneRoot, camera, preloaded, events, kindFilter });
  scheduler.tickToClipTime(Infinity);

  return {
    tick: (dt) => scheduler.tickRuntimes(dt),
    activeCount: () => scheduler.activeCount(),
    eventsFired: () => scheduler._eventsFired(),
    activeRuntimes: () => scheduler._activeRuntimes(),
    dispose: () => {
      scheduler.disposeAll();
      disposePreloaded(preloaded);
    },
  };
}
