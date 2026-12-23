import { spawnParticleRuntime, computeParticleDurationSec } from './particle/runtime';
import { spawnContainerRuntime, computeContainerDurationSec } from './container';
import { spawnDecalRuntime, computeDecalDurationSec } from './decal/runtime';
import { spawnGridDecalRuntime, computeGridDecalDurationSec } from './grid-decal/runtime';
import { spawnLightningRuntime, computeLightningDurationSec } from './lightning/runtime';
import { spawnTrailRuntime, computeTrailDurationSec, isTrailFedByGame } from './trail/runtime';
import { spawnRingRuntime, computeRingDurationSec } from './ring/runtime';
import { spawnModelRuntime, computeModelDurationSec } from './model/runtime';
import { spawnLightRuntime, computeLightDurationSec } from './light/runtime';
import { createNoopRuntime } from './noop';
import { isUnsupportedWarp } from './warp';
import { applyDrawOrder } from './draw-order';
import { withPixelShader } from './pixel-shader';
import { hasHlslShader, withHlslShader, withShaderTexture } from './hlsl-shader';
import { spawnWithStartDelay } from './start-delay';
import { atSpeed, type DurationContext, type DurationElement, type GfxLike } from './duration';
import type { ElementBody, ElementBodyKind } from '../gfx/types';
import type { GfxElement } from '../../../types/autoangel';
import type { GfxElementRuntime, SpawnOpts } from './types';

/** Kinds that produce a real (non-noop) runtime. Keep in sync with the switch
 *  in `spawnBody`. */
export const RENDERABLE_KINDS: ReadonlySet<ElementBodyKind> = new Set([
  'particle', 'container', 'decal', 'grid_decal_3d', 'lightning', 'lightning_ex', 'trail', 'ring',
  'model', 'light',
]);

export function isRenderableKind(kind: ElementBodyKind): boolean {
  return RENDERABLE_KINDS.has(kind);
}

export function spawnElementRuntime(
  body: ElementBody,
  opts: SpawnOpts,
): GfxElementRuntime {
  // Engine `A3DGFXEx` skips dummy elements: they are templates a particle
  // system clones onto each particle (`DummyEle`, see particle/dummies.ts),
  // never drawn on their own.
  if (opts.element.is_dummy) return createNoopRuntime(opts.three);
  if (opts.kindFilter && !opts.kindFilter(body.kind)) {
    return createNoopRuntime(opts.three);
  }
  if (isUnsupportedWarp(opts.element)) return createNoopRuntime(opts.three);
  const element = withShaderTexture(opts.element);
  // An element has one pixel shader; the older kind is what's left without HLSL.
  const withShader = hasHlslShader(element) ? withHlslShader : withPixelShader;
  return spawnWithStartDelay({ ...opts, element }, (delayed) => {
    const runtime = withShader(spawnBody(body, delayed), delayed);
    applyDrawOrder(runtime.root, opts.element);
    return runtime;
  });
}

function spawnBody(body: ElementBody, opts: SpawnOpts): GfxElementRuntime {
  switch (body.kind) {
    case 'particle':
      return spawnParticleRuntime(body, opts);
    case 'container':
      return spawnContainerRuntime(body, opts);
    case 'decal':
      return spawnDecalRuntime(body, opts);
    case 'grid_decal_3d':
      return spawnGridDecalRuntime(body, opts);
    case 'lightning':
    case 'lightning_ex':
      return spawnLightningRuntime(body, opts);
    case 'trail':
      return spawnTrailRuntime(body, opts);
    case 'ring':
      return spawnRingRuntime(body, opts);
    case 'model':
      return spawnModelRuntime(body, opts);
    case 'light':
      return spawnLightRuntime(opts);
    default:
      return createNoopRuntime(opts.three);
  }
}

/** Mirrors the spawn switch — each renderable kind's helper lives next to
 *  its spawner. Non-renderable kinds return 0 (they spawn as noops). */
export function computeElementDurationSec(
  el: DurationElement,
  ctx: DurationContext,
): number {
  const kind = el.body.kind;
  if (!ctx.isRenderable(kind) || isUnsupportedWarp(el) || el.is_dummy) return 0;
  switch (kind) {
    case 'particle': return computeParticleDurationSec(el, ctx);
    case 'container': return computeContainerDurationSec(el, ctx);
    case 'decal': return computeDecalDurationSec(el, ctx);
    case 'grid_decal_3d': return computeGridDecalDurationSec(el, ctx);
    case 'lightning':
    case 'lightning_ex': return computeLightningDurationSec(el, ctx);
    case 'trail': return computeTrailDurationSec(el, ctx);
    case 'ring': return computeRingDurationSec(el, ctx);
    case 'model': return computeModelDurationSec(el, ctx);
    case 'light': return computeLightDurationSec(el, ctx);
    default: return 0;
  }
}

/** Predicted lifetime of a whole GFX file at its own `play_speed` = max over
 *  its renderable elements. */
export function computeGfxDurationSec(
  gfx: GfxLike | null | undefined,
  ctx: DurationContext,
): number {
  if (!gfx) return 0;
  let max = 0;
  for (const el of gfx.elements) {
    const d = computeElementDurationSec(el, ctx);
    if (d > max) max = d;
  }
  return atSpeed(max, gfx.play_speed ?? 1);
}

/**
 * Auto-loop signal: true when at least one runtime implements `finished()`
 * and every runtime that implements it is finished. Runtimes without
 * `finished()` (infinite emitters) play forever — we never auto-loop a
 * scene composed exclusively of them.
 */
export function allActiveFinished(runtimes: Iterable<GfxElementRuntime>): boolean {
  let anyHasFinished = false;
  for (const rt of runtimes) {
    if (rt.finished) {
      anyHasFinished = true;
      if (!rt.finished()) return false;
    }
  }
  return anyHasFinished;
}

/**
 * Label describing why an element won't be visible in the model-viewer
 * preview, or `null` if it will render. Drives the GFX tooltip's
 * "not previewed" summary. Keep in sync with `spawnBody` +
 * per-spawner skip rules.
 */
export function elementSkipReason(element: GfxElement): string | null {
  const body = element.body;
  if (!body) return 'unknown';
  if (isUnsupportedWarp(element)) return 'space warp';
  if (element.is_dummy) return 'particle template';
  switch (body.kind) {
    case 'particle':
    case 'container':
    case 'decal':
    case 'grid_decal_3d':
    case 'lightning':
    case 'lightning_ex':
    case 'ring':
    case 'model':
    case 'light':
      return null;
    case 'trail':
      return isTrailFedByGame(body) ? 'trail (drawn by weapon swings)' : null;
    default:
      return body.kind;
  }
}
