import { spawnElementRuntime, computeGfxDurationSec } from './registry';
import { createAnimatedGroupPair } from './animated-group';
import { argbChannels } from '../gfx/util/argb';
import { ENGINE_PATH_PREFIXES } from '../gfx/util/resolveEnginePath';
import { atSpeed, type DurationContext, type DurationElement, keyPointsDurationSec, repeatPasses } from './duration';
import type { ElementBody } from '../gfx/types';
import type { GfxElementRuntime, SpawnOpts } from './types';

type ContainerBody = Extract<ElementBody, { kind: 'container' }>;

export function computeContainerDurationSec(
  el: DurationElement,
  ctx: DurationContext,
): number {
  const ownDur = keyPointsDurationSec(el);
  if (el.body.kind !== 'container') return ownDur;
  const path = el.body.gfx_path;
  if (!path) return ownDur;
  if (ctx.visiting.has(path)) return ownDur;
  const child = ctx.resolve(path);
  if (!child) return ownDur;
  const next = new Set(ctx.visiting); next.add(path);
  const childCtx: DurationContext = { ...ctx, visiting: next };
  // The nested GFX waits for the container's own start.
  const startSec = (el.key_point_set?.start_time ?? 0) / 1000;
  const childSec = atSpeed(computeGfxDurationSec(child, childCtx), el.body.play_speed ?? 1);
  return Math.max(ownDur, startSec + childSec);
}

/**
 * Runtime for GfxContainer elements (type 200). Mounts one child runtime per
 * element of the preloaded nested GFX synchronously. Mirrors
 * `A3DGFXContainer::TickAnimation` for the common case; skipped for this
 * milestone: out_color tint, dummy_use_g_scale.
 */
export function spawnContainerRuntime(
  body: ContainerBody,
  opts: SpawnOpts,
): GfxElementRuntime {
  const { outer, animated, animator } = createAnimatedGroupPair(
    opts.three, opts.element, opts.gfxScale,
  );
  let children: GfxElementRuntime[] = [];
  /** Opacity of the nested GFX: its own times the container's. */
  const alpha = { value: 1 };
  let childAlpha = 1;
  let pass = 0;
  let elapsedMs = 0;
  let elapsedSec = 0;
  const restarts = body.loop_flag && animator != null && repeatPasses(opts.element.repeat_count) > 1;

  let spawnChildren = () => {};
  const resolved = opts.pkg.resolveEngine(body.gfx_path, ENGINE_PATH_PREFIXES.gfx);
  const preloaded = resolved ? opts.preloadedGfx?.get(resolved) : null;
  const cycle = resolved != null && (opts.visiting?.has(resolved) ?? false);
  if (cycle) {
    console.warn('[gfx-runtime] container cycle skipped:', resolved);
  } else if (resolved && !preloaded) {
    console.warn('[gfx-runtime] container nested gfx not preloaded:', resolved);
  } else if (preloaded && resolved) {
    const visiting = new Set(opts.visiting ?? []);
    visiting.add(resolved);
    childAlpha = (preloaded as any).default_alpha ?? 1;
    spawnChildren = () => {
      for (const el of (preloaded as any).elements ?? []) {
        const rt = spawnElementRuntime(el.body, {
          ...opts,
          element: el,
          siblings: (preloaded as any).elements,
          // `outer` already carries the scale of the enclosing GFX.
          gfxScale: (preloaded as any).default_scale ?? 1,
          gfxSpeed: opts.gfxSpeed * (body.play_speed ?? 1) * ((preloaded as any).play_speed ?? 1),
          alpha,
          visiting,
        });
        animated.add(rt.root);
        children.push(rt);
      }
    };
    spawnChildren();
  }

  return {
    root: outer,
    tick(dt) {
      elapsedMs += dt * 1000 * opts.gfxSpeed;
      elapsedSec += dt;
      const sample = animator?.tickTo(elapsedMs, animated);
      if (!animated.visible) return;
      if (animator && animator.pass() !== pass) {
        pass = animator.pass();
        if (body.loop_flag) {
          for (const c of children) c.dispose();
          children = [];
          spawnChildren();
        }
      }
      const ownAlpha = sample ? argbChannels(sample.color)[3] : 1;
      alpha.value = ownAlpha * (opts.alpha?.value ?? 1) * childAlpha;
      for (const c of children) c.tick(dt);
    },
    dispose() {
      for (const c of children) c.dispose();
      outer.removeFromParent?.();
    },
    finished: () => {
      // Engine truncates contained GFX to the event's timeSpan when set.
      if (opts.timeSpanSec !== undefined && elapsedSec >= opts.timeSpanSec) {
        return true;
      }
      if (animator?.finished()) return true;
      // The next repeat starts the children over.
      if (restarts) return false;
      for (const c of children) {
        if (!c.finished?.()) return false;
      }
      return true;
    },
  };
}
