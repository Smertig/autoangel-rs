import { createAnimatedGroupPair } from '../animated-group';
import { keyPointsDurationSec, type DurationContext, type DurationElement } from '../duration';
import { createNoopRuntime } from '../noop';
import { createRibbonMesh } from '../ribbon';
import { resolvePreloadedTexture } from '../texture';
import type { ElementBody } from '../../gfx/types';
import type { GfxElementRuntime, SpawnOpts } from '../types';

type RingBody = Extract<ElementBody, { kind: 'ring' }>;

/** Used when the file has no `Sects` or 0. */
const DEFAULT_SECTS = 36;

export function computeRingDurationSec(el: DurationElement, _ctx: DurationContext): number {
  return keyPointsDurationSec(el);
}

/** Runtime for rings (type 140): the side of a cylinder or a cone around +Y.
 *  Mirrors `A3DGFXRing`. */
export function spawnRingRuntime(body: RingBody, opts: SpawnOpts): GfxElementRuntime {
  const { element, three: THREE } = opts;
  if (!element.tex_file) return createNoopRuntime(THREE);
  const texture = resolvePreloadedTexture(
    element.tex_file, opts.pkg, opts.preloadedTextures, body.kind,
  );
  if (!texture) return createNoopRuntime(THREE);

  const { outer, animated, animator } = createAnimatedGroupPair(THREE, element, opts.gfxScale);
  const sects = body.sects || DEFAULT_SECTS;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ribbon = createRibbonMesh(sects + 1, element, texture as any, THREE);
  animated.add(ribbon.object3D);

  // The pitch moves the edges in and out, at most until one becomes a point.
  const slope = Math.max(-body.radius, Math.min(body.radius, body.height / 2 * Math.tan(body.pitch)));
  const lower = body.radius + slope, upper = body.radius - slope;
  const bottom = (body.org_at_center ?? true) ? -body.height / 2 : 0;
  for (let i = 0; i <= sects; i++) {
    const u = i / sects;
    const x = Math.cos(u * 2 * Math.PI), z = Math.sin(u * 2 * Math.PI);
    ribbon.setRow(
      i, [x * lower, bottom, z * lower], [x * upper, bottom + body.height, z * upper],
      [u, 1], [u, 0], [1, 1, 1, 1],
    );
  }

  let elapsed = 0;
  let elapsedMs = 0;
  return {
    root: outer,
    tick(dt) {
      elapsed += dt;
      elapsedMs += dt * opts.gfxSpeed * 1000;
      const sample = animator?.tickTo(elapsedMs, animated);
      const scale = sample?.scale ?? 1;
      const radial = body.no_rad_scale ? 1 : scale;
      animated.scale.set(radial, body.no_hei_scale ? 1 : scale, radial);
      ribbon.object3D.rotation.y = sample?.rad2d ?? 0;
      ribbon.commit(sects + 1, sample?.color ?? 0xffffffff, opts.alpha?.value ?? 1, elapsedMs);
    },
    dispose() {
      ribbon.dispose();
      outer.removeFromParent();
    },
    finished: () => (animator?.finished() ?? false)
      || (opts.timeSpanSec !== undefined && elapsed >= opts.timeSpanSec),
  };
}
