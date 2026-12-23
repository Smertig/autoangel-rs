import type { Object3D } from 'three';
import { spawnElementRuntime } from '../registry';
import type { ParticleInstance, SimState } from './simulation';
import type { ElementBody, GfxElement } from '../../gfx/types';
import type { GfxElementRuntime, SpawnOpts } from '../types';

type ParticleBody = Extract<ElementBody, { kind: 'particle' }>;

export interface ParticleDummies {
  readonly object3D: Object3D;
  /** Move every clone to its particle and advance it by `dt` seconds.
   *  `alpha` is the emitter's own opacity. */
  update(state: SimState, dt: number, alpha: number): void;
  dispose(): void;
}

/**
 * The template the emitter clones onto its particles (`DummyEle`), or null.
 * Only containers and trails qualify: the other kinds we render ignore the particle in
 * the engine too (`A3DGFXElement::DummyTick` is empty).
 */
export function findDummyElement(opts: SpawnOpts): GfxElement | null {
  const name = opts.element.dummy_ele;
  if (!name) return null;
  const dummy = opts.siblings?.find((el) => el.name === name && el.is_dummy);
  return dummy?.body.kind === 'container' || dummy?.body.kind === 'trail' ? dummy : null;
}

interface Clone {
  runtime: GfxElementRuntime;
  mount: Object3D;
  alpha: { value: number };
  /** Color and scale for a trail clone; containers take neither. */
  particle: { rgb: [number, number, number]; scale: number };
}

/** Draws a clone of `dummy` in place of each particle, as the engine does in
 *  `A3DParticleSystemEx::TickDummy` and `Render_Dummy`. */
export function createParticleDummies(
  body: ParticleBody,
  dummy: GfxElement,
  opts: SpawnOpts,
): ParticleDummies {
  const THREE = opts.three;
  const object3D = new THREE.Group();
  const clones = new Map<ParticleInstance, Clone>();
  const useGfxScale = dummy.body.kind === 'container' && dummy.body.dummy_use_g_scale;
  const isTrail = dummy.body.kind === 'trail';
  // A clone follows the particle instead of its own keypoints.
  const element: GfxElement = { ...dummy, is_dummy: 0, key_point_set: undefined };

  const zAxis = new THREE.Vector3(0, 0, 1);
  const turn = new THREE.Quaternion();
  const dir = new THREE.Vector3();
  const sideX = new THREE.Vector3();
  const sideY = new THREE.Vector3();
  const basis = new THREE.Matrix4();

  const spawn = (p: ParticleInstance): Clone => {
    const alpha = { value: 1 };
    const particle: Clone['particle'] = { rgb: [p.r, p.g, p.b], scale: p.scale };
    const runtime = spawnElementRuntime(element.body, {
      ...opts, element, alpha, siblings: undefined,
      particle: isTrail ? particle : undefined,
      // The emitter's group already carries the GFX scale.
      gfxScale: 1,
      timeSpanSec: undefined,
    });
    const mount = new THREE.Group();
    mount.add(runtime.root);
    object3D.add(mount);
    return { runtime, mount, alpha, particle };
  };

  const remove = (clone: Clone) => {
    clone.runtime.dispose();
    clone.mount.removeFromParent();
  };

  // Engine `_build_matrix`: local +Z along the movement.
  const faceMovement = (p: ParticleInstance, mount: Object3D) => {
    dir.set(p.px - p.oldX, p.py - p.oldY, p.pz - p.oldZ);
    if (dir.lengthSq() < 1e-12) dir.set(p.dx, p.dy, p.dz);
    dir.normalize();
    if (Math.abs(dir.y) > 0.999) {
      sideY.set(1, 0, 0).cross(dir).negate().normalize();
      sideX.crossVectors(sideY, dir);
    } else {
      sideX.set(0, 1, 0).cross(dir).normalize();
      sideY.crossVectors(dir, sideX);
    }
    mount.quaternion.setFromRotationMatrix(basis.makeBasis(sideX, sideY, dir));
  };

  return {
    object3D,
    update(state, dt, alpha) {
      const alive = new Set(state.alive);
      for (const [p, clone] of clones) {
        if (alive.has(p)) continue;
        remove(clone);
        clones.delete(p);
      }
      // Trails take the emitter's keypoint scale and the GFX scale; containers
      // ignore the first, and the second too unless they ask for it. The
      // parent group applies both, but not to particles in world space.
      const { emitter } = state;
      const factor = emitter
        ? isTrail ? (body.facing ? emitter.scale : 1) : useGfxScale ? opts.gfxScale : 1
        : isTrail ? 1 : 1 / ((object3D.parent?.scale.x ?? 1) * (useGfxScale ? 1 : opts.gfxScale) || 1);
      for (const p of state.alive) {
        let clone = clones.get(p);
        if (!clone) clones.set(p, clone = spawn(p));
        clone.mount.position.set(p.px, p.py, p.pz);
        clone.mount.scale.setScalar(p.scale * factor);
        if (body.facing) faceMovement(p, clone.mount);
        else {
          clone.mount.quaternion.setFromAxisAngle(zAxis, p.rot);
          if (p.turn) clone.mount.quaternion.premultiply(turn.fromArray(p.turn));
        }
        clone.alpha.value = p.a * alpha;
        clone.particle.rgb = [p.r, p.g, p.b];
        clone.particle.scale = p.scale;
        clone.runtime.tick(dt);
      }
    },
    dispose() {
      for (const clone of clones.values()) remove(clone);
      clones.clear();
      object3D.removeFromParent();
    },
  };
}
