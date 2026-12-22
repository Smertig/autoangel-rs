import type { Quaternion, Vector3 } from 'three';
import { argbChannels } from '../../gfx/util/argb';
import { createAnimatedGroupPair } from '../animated-group';
import { createNoopRuntime } from '../noop';
import { createRibbonMesh } from '../ribbon';
import { resolvePreloadedTexture } from '../texture';
import { type DurationContext, type DurationElement, keyPointsDurationSec } from '../duration';
import { ageKeys, MAX_LINE_KEYS, smoothKeys, type TrailKey } from './keys';
import type { ElementBody } from '../../gfx/types';
import type { GfxElementRuntime, SpawnOpts } from '../types';

type TrailBody = Extract<ElementBody, { kind: 'trail' }>;

/** `TRAIL_LERP_ANGLE`: turns above it get intermediate keys. The engine
 *  compares it with the angle between quaternions, half the turn itself. */
const MAX_TURN = (6 * Math.PI) / 180;

/** The game itself feeds such trails (say, with the path of a swung weapon);
 *  a preview has nothing to feed them. */
export function isTrailFedByGame(body: TrailBody): boolean {
  return body.enable_mat || body.enable_org_pos1 || body.enable_org_pos2;
}

export function computeTrailDurationSec(el: DurationElement, _ctx: DurationContext): number {
  return keyPointsDurationSec(el);
}

/**
 * Runtime for trails (type 110): a strip through the recent positions of a
 * segment that moves with the element. Each position fades out within
 * `seg_life`. Mirrors `A3DTrail`; an element that stays put draws nothing.
 *
 * `spline` 2 (one position per keypoint) is drawn as 0. `sample_freq`,
 * `perturb_mode` and `face_camera` are absent from the engine sources we have.
 */
export function spawnTrailRuntime(body: TrailBody, opts: SpawnOpts): GfxElementRuntime {
  const { element, particle, three: THREE } = opts;
  if (!element.tex_file || body.seg_life <= 0) return createNoopRuntime(THREE);
  if (!particle && isTrailFedByGame(body)) return createNoopRuntime(THREE);
  const texture = resolvePreloadedTexture(
    element.tex_file, opts.pkg, opts.preloadedTextures, body.kind,
  );
  if (!texture) return createNoopRuntime(THREE);

  const { outer, animated, animator } = createAnimatedGroupPair(THREE, element, opts.gfxScale);
  const smooth = body.spline === 1;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ribbon = createRibbonMesh(MAX_LINE_KEYS, element, texture as any, THREE);
  outer.add(ribbon.object3D);
  // A bound trail moves along with its parent. Others keep their keys in world
  // space, so the mesh must not inherit any transform.
  const bound = !!body.bind && !particle;
  if (!bound) ribbon.object3D.matrixWorldAutoUpdate = false;

  const center = new THREE.Vector3(...body.org_pos1)
    .add(new THREE.Vector3(...body.org_pos2)).multiplyScalar(0.5);
  const half = new THREE.Vector3(...body.org_pos2)
    .sub(new THREE.Vector3(...body.org_pos1)).multiplyScalar(0.5);

  const keys: TrailKey[] = [];
  let last: { pos: Vector3; turn: Quaternion } | null = null;
  let pass = 0;
  let elapsedMs = 0;
  let elapsed = 0;

  const addSegment = (ms: number, width: number, rgba: TrailKey['rgba']) => {
    if (bound) animated.updateMatrix();
    else animated.updateWorldMatrix(true, false);
    const pos: Vector3 = new THREE.Vector3();
    const turn: Quaternion = new THREE.Quaternion();
    const scale: Vector3 = new THREE.Vector3();
    (bound ? animated.matrix : animated.matrixWorld).decompose(pos, turn, scale);

    const steps = last && !smooth
      ? Math.floor(last.turn.angleTo(turn) / 2 / MAX_TURN) + 1 : 1;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const at = last ? last.pos.clone().lerp(pos, t) : pos;
      const facing = last ? last.turn.clone().slerp(turn, t) : turn;
      const edge = (side: number): Vector3 => center.clone().addScaledVector(half, side * width)
        .multiply(scale).applyQuaternion(facing).add(at);
      const life = body.seg_life - (1 - t) * ms;
      if (life > 0) keys.push({ a: edge(-1), b: edge(1), life, rgba });
    }
    if (!smooth && keys.length > MAX_LINE_KEYS) keys.splice(0, keys.length - MAX_LINE_KEYS);
    last = { pos, turn };
  };

  return {
    root: outer,
    tick(dt) {
      const ms = dt * opts.gfxSpeed * 1000;
      if (ms <= 0) return;
      elapsed += dt;
      elapsedMs += ms;
      const sample = animator?.tickTo(elapsedMs, animated);
      // A new pass starts elsewhere; don't draw a streak to it.
      const nextPass = animator?.pass() ?? 0;
      if (nextPass !== pass) {
        pass = nextPass;
        keys.length = 0;
        last = null;
      }
      // The mesh hangs on `outer`, which the animator doesn't hide.
      ribbon.object3D.visible = animated.visible;
      if (!animated.visible) return;

      // The keypoint scale only widens the trail.
      animated.scale.setScalar(1);
      animated.rotateZ(sample?.rad2d ?? 0);
      ageKeys(keys, ms);
      addSegment(
        ms,
        particle?.scale ?? sample?.scale ?? 1,
        particle ? [...particle.rgb, 1] : argbChannels(sample?.color ?? 0xffffffff),
      );

      const rows = smooth ? smoothKeys(keys) : keys;
      ribbon.reserve(rows.length);
      rows.forEach(({ a, b, life, rgba: [r, g, bl, alpha] }, i) => {
        const left = life / body.seg_life;
        ribbon.setRow(i, a.toArray(), b.toArray(), [0, left], [1, left], [r, g, bl, alpha * left]);
      });
      ribbon.commit(rows.length, 0xffffffff, opts.alpha?.value ?? 1, elapsedMs);
    },
    dispose() {
      ribbon.dispose();
      outer.removeFromParent();
    },
    finished: () => (animator?.finished() ?? false)
      || (opts.timeSpanSec !== undefined && elapsed >= opts.timeSpanSec),
  };
}
