import type { AnimEvent } from './event-map';
import type { GfxElementRuntime } from './types';

interface SchedulerArgs {
  events: AnimEvent[];
  spawn: (ev: AnimEvent) => GfxElementRuntime;
  bones: any[];
  sceneRoot: any;
}

export interface GfxEventScheduler {
  /** Advance clip-time cursor (seconds); fires any events newly crossed. As in the engine,
   *  an event whose effect still plays is passed by, so endless ones don't pile up on loops. */
  tickToClipTime(tSec: number): void;
  /** Per-frame dt advance for active runtimes; disposes any that report finished. */
  tickRuntimes(dtSec: number): void;
  /** Mark a loop boundary — non-once events from `fromSec` on become re-eligible, all by default. */
  onLoop(fromSec?: number): void;
  /**
   * Register one more runtime of the effect of `ev`, for ticking and disposal:
   * an effect has a runtime per element, while `spawn` returns only one. The
   * effect plays until all of them have finished.
   */
  attachRuntime(ev: AnimEvent, rt: GfxElementRuntime): void;
  /** Tear down everything (clip change or viewer unmount). */
  disposeAll(): void;
  /** Number of live runtimes. 0 after `tickRuntimes` means that nothing plays until the next event. */
  activeCount(): number;
  /** Test-only: cumulative spawn-callback invocations. Survives noops that
   *  finish on the same frame they spawn (`activeCount` doesn't). */
  _eventsFired(): number;
  /** Diagnostics: snapshot of currently-active runtimes (read-only). */
  _activeRuntimes(): readonly GfxElementRuntime[];
}

export function createGfxEventScheduler(args: SchedulerArgs): GfxEventScheduler {
  // Sentinel "before any possible startTime" so events at startTime=0 fire
  // on the first tick. Many ECMs place skill effects at t=0; without this,
  // `last < startSec` is `0 < 0` and the event silently never fires.
  let last = -Infinity;
  const firedOnce = new Set<AnimEvent>();
  const active: { ev: AnimEvent; rt: GfxElementRuntime }[] = [];
  let firedCount = 0;

  return {
    tickToClipTime(t) {
      for (const ev of args.events) {
        if (firedOnce.has(ev)) continue;
        const startSec = ev.startTime / 1000;
        if (last < startSec && startSec <= t && !active.some((playing) => playing.ev === ev)) {
          active.push({ ev, rt: args.spawn(ev) });
          firedCount++;
          if (ev.once) firedOnce.add(ev);
        }
      }
      last = t;
    },
    tickRuntimes(dt) {
      for (let i = active.length - 1; i >= 0; i--) {
        const { rt } = active[i];
        rt.tick(dt);
        if (rt.finished?.()) {
          rt.dispose();
          active.splice(i, 1);
        }
      }
    },
    onLoop(fromSec = -Infinity) {
      // By default, reset to the same "before any possible startTime" sentinel as init
      // so events at startTime=0 re-fire on the next iteration's first tick.
      // An event at `fromSec` itself is among them, though files keep whole milliseconds.
      last = (Math.floor(fromSec * 1000) - 0.5) / 1000;
      // Non-once events auto-eligible — firedOnce only retains once=true.
    },
    attachRuntime(ev, rt) {
      active.push({ ev, rt });
    },
    disposeAll() {
      while (active.length > 0) active.pop()!.rt.dispose();
    },
    activeCount() {
      return active.length;
    },
    _eventsFired() {
      return firedCount;
    },
    _activeRuntimes() {
      // Snapshot — caller mutating the array (or iterating during a tick
      // that itself mutates `active`) must not corrupt scheduler state.
      return active.map(({ rt }) => rt);
    },
  };
}
