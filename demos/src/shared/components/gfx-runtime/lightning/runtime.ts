import { createAnimatedGroupPair } from '../animated-group';
import { createNoopRuntime } from '../noop';
import { createRibbonMesh, type Vec3 } from '../ribbon';
import { resolvePreloadedTexture } from '../texture';
import { type DurationContext, type DurationElement, keyPointsDurationSec } from '../duration';
import { createGrowth } from './growth';
import { createNoise } from '../../gfx/util/noise';
import {
  buildLightningPath, buildOffsets, profile, sampleAmplitude, type LightningBody,
} from './path';
import type { GfxElementRuntime, SpawnOpts } from '../types';

/** The engine raises shorter noise intervals to this. */
const MIN_INTERVAL_MS = 50;

export function computeLightningDurationSec(
  el: DurationElement,
  _ctx: DurationContext,
): number {
  return keyPointsDurationSec(el);
}

/**
 * Runtime for lightning (types 150 and 152): a camera-facing strip along a
 * curve or a straight line, shaken by noise that is redrawn every `interval`.
 * Mirrors `A3DGFXLightning` and `A3DGFXLightningEx`.
 *
 * `pos1_enable` / `pos2_enable` let the game move the ends (say, between two
 * characters); a preview has nothing to feed them, so the file's own ends
 * stay. `wave_moving` and `fix_wave_length` are ignored, as in the engine
 * sources we have. So is `ResetLoopEnd`, which the parser doesn't expose: a
 * growing bolt always starts over with its keypoints.
 */
export function spawnLightningRuntime(
  body: LightningBody,
  opts: SpawnOpts,
): GfxElementRuntime {
  const { element, three: THREE } = opts;
  const { fields } = body;
  const kps = element.key_point_set;
  // Engine: no tex_file → no render slot.
  if (!element.tex_file) return createNoopRuntime(THREE);
  const path = buildLightningPath(fields, kps);
  if (!path) return createNoopRuntime(THREE);
  const texture = resolvePreloadedTexture(
    element.tex_file, opts.pkg, opts.preloadedTextures, body.kind,
  );
  if (!texture) return createNoopRuntime(THREE);

  const { outer, animated, animator } = createAnimatedGroupPair(THREE, element, opts.gfxScale);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ribbon = createRibbonMesh(path.points.length, element, texture as any, THREE);
  // A curve already holds its final positions: keypoint transforms don't move it.
  const parent = path.curved ? outer : animated;
  parent.add(ribbon.object3D);

  const growth = path.curved ? createGrowth(body, kps, path.points.length) : null;
  const noise = createNoise(fields.noise_ctrl, Math.random);
  const intervalMs = Math.max(MIN_INTERVAL_MS, fields.interval);

  const widthMid = fields.width_mid ?? (fields.width_start + fields.width_end) / 2;
  const alphaStart = fields.alpha_start ?? 1;
  const alphaEnd = fields.alpha_end ?? 1;
  const alphaMid = fields.alpha_mid ?? (alphaStart + alphaEnd) / 2;
  const renderSide = body.kind === 'lightning_ex' ? body.render_side : 0;
  // Edge offsets in half-widths: centered, or the whole ribbon on one side.
  const [edgeA, edgeB] = renderSide === 1 ? [0, 2] : renderSide === 2 ? [-2, 0] : [-1, 1];
  const fixedNormal = path.curved && fields.use_normal ? fields.normal : undefined;

  let offsets: Vec3[] = [];
  let shake = -1;
  let elapsedMs = 0;
  let elapsed = 0;

  const camera = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const lastPos = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const side = new THREE.Vector3();
  const lastSide = new THREE.Vector3();
  const edge = (k: number): Vec3 =>
    [pos.x + side.x * k, pos.y + side.y * k, pos.z + side.z * k];

  /** Write points [first, end) facing the camera; returns the row count. */
  const writeRows = (first: number, end: number, localMs: number, scale: number): number => {
    const rows = end - first;
    if (rows < 2) return 0;
    parent.updateWorldMatrix(true, false);
    if (opts.camera) parent.worldToLocal(opts.camera.getWorldPosition(camera));
    const amplitude = sampleAmplitude(fields, localMs);
    for (let row = 0; row < rows; row++) {
      const i = first + row;
      const point = path.points[i];
      pos.fromArray(point.pos).addScaledVector(side.fromArray(offsets[i]), amplitude);

      if (path.curved && row > 0) dir.subVectors(pos, lastPos);
      else dir.fromArray(point.dir);
      lastPos.copy(pos);
      if (fixedNormal) side.fromArray(fixedNormal);
      else side.subVectors(pos, camera);
      side.crossVectors(dir, side).normalize();
      // A curve may turn past the view direction; keep the ribbon untwisted.
      if (path.curved && row > 0 && side.dot(lastSide) < 0) side.negate();
      lastSide.copy(side);

      const u = row / (rows - 1);
      const t = path.curved ? u : point.along;
      side.multiplyScalar(profile(fields.width_start, widthMid, fields.width_end, t) * scale);
      const alpha = profile(alphaStart, alphaMid, alphaEnd, t) * (growth?.fade(i, localMs) ?? 1);
      ribbon.setRow(row, edge(edgeA), edge(edgeB), [u, 1], [u, 0], [1, 1, 1, alpha]);
    }
    return rows;
  };

  return {
    root: outer,
    tick(dt) {
      elapsed += dt;
      elapsedMs += dt * opts.gfxSpeed * 1000;
      const sample = animator?.tickTo(elapsedMs, animated);
      // A curve hangs on `outer`, which the animator doesn't hide.
      ribbon.object3D.visible = animated.visible;
      // The engine leaves the keypoint scale out of the ends' transform; it
      // only widens the bolt.
      animated.scale.setScalar(1);
      animated.rotateZ(sample?.rad2d ?? 0);

      const step = Math.floor(elapsedMs / intervalMs);
      if (step !== shake) {
        shake = step;
        offsets = buildOffsets(path, fields, noise, Math.random);
      }
      const localMs = animator?.passMs() ?? elapsedMs;
      const { first, end } = growth?.range(localMs) ?? { first: 0, end: path.points.length };
      const rows = writeRows(first, end, localMs, sample?.scale ?? 1);
      ribbon.commit(rows, sample?.color ?? 0xffffffff, opts.alpha?.value ?? 1, elapsedMs);
    },
    dispose() {
      ribbon.dispose();
      outer.removeFromParent();
    },
    finished: () => (animator?.finished() ?? false)
      || (opts.timeSpanSec !== undefined && elapsed >= opts.timeSpanSec),
  };
}
