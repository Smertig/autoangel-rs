import type { GfxElementRuntime, SpawnOpts } from './types';

/**
 * Holds an element back until its `KeyPointSet.start_time`: until then the
 * engine neither draws nor advances it (`A3DGFXKeyPointSet::TickAnimation`).
 * Loops don't repeat the delay. The runtime's own clock starts with the
 * element, so `spawn` gets a time span with the delay taken off.
 */
export function spawnWithStartDelay(
  opts: SpawnOpts,
  spawn: (opts: SpawnOpts) => GfxElementRuntime,
): GfxElementRuntime {
  const startMs = opts.element.key_point_set?.start_time ?? 0;
  const delaySec = startMs / 1000 / opts.gfxSpeed;
  if (!(delaySec > 0 && delaySec < Infinity)) return spawn(opts);

  const inner = spawn({
    ...opts,
    timeSpanSec: opts.timeSpanSec === undefined ? undefined : Math.max(0, opts.timeSpanSec - delaySec),
  });
  // Callers own the visibility and transform of `root`, hence the wrapper.
  const root = new opts.three.Group();
  inner.root.visible = false;
  root.add(inner.root);

  let waited = 0;
  let started = false;
  return {
    root,
    tick(dt) {
      if (started) {
        inner.tick(dt);
        return;
      }
      waited += dt;
      if (waited < delaySec) return;
      started = true;
      inner.root.visible = true;
      inner.tick(waited - delaySec);
    },
    dispose() {
      inner.dispose();
      root.removeFromParent();
    },
    // A waiting element is unfinished unless its time span ends before the start.
    finished: inner.finished && (() => (started
      ? inner.finished!()
      : opts.timeSpanSec !== undefined && waited >= opts.timeSpanSec)),
  };
}
