import { createAnimatedGroupPair } from '../animated-group';
import { keyPointsDurationSec, type DurationContext, type DurationElement } from '../duration';
import type { GfxElementRuntime, SpawnOpts } from '../types';

export function computeLightDurationSec(el: DurationElement, _ctx: DurationContext): number {
  return keyPointsDurationSec(el);
}

/**
 * Runtime for lights (type 130), which light the models around. The game takes
 * only the place and the color from the file: every light reaches 10 m and is
 * `2 * color / (0.4 * distance)` strong (`CECSceneLights::GetSceneLight`). It
 * also adds a tenth of that as ambient light, which is left out here.
 */
export function spawnLightRuntime(opts: SpawnOpts): GfxElementRuntime {
  const { three: THREE } = opts;
  const { outer, animated, animator } = createAnimatedGroupPair(opts);
  // three divides the light by pi in its materials.
  const light = new THREE.PointLight(0xffffff, 0, 10, 1);
  animated.add(light);

  let elapsed = 0;
  let elapsedMs = 0;
  return {
    root: outer,
    tick(dt) {
      elapsed += dt;
      elapsedMs += dt * opts.gfxSpeed * 1000;
      const argb = animator?.tickTo(elapsedMs, animated)?.color ?? 0xffffffff;
      const alpha = Math.min(1, ((argb >>> 24) / 255) * (opts.alpha?.value ?? 1));
      light.color.setHex(argb & 0xffffff);
      light.intensity = (2 / 0.4) * Math.PI * alpha;
    },
    dispose() {
      light.dispose();
      outer.removeFromParent();
    },
    finished: () => (animator?.finished() ?? false)
      || (opts.timeSpanSec !== undefined && elapsed >= opts.timeSpanSec),
  };
}
