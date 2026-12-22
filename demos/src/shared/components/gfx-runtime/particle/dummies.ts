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
 * Only containers qualify: the other kinds we render ignore the particle in
 * the engine too (`A3DGFXElement::DummyTick` is empty).
 */
export function findDummyElement(opts: SpawnOpts): GfxElement | null {
  const name = opts.element.dummy_ele;
  if (!name) return null;
  const dummy = opts.siblings?.find((el) => el.name === name && el.is_dummy);
  return dummy?.body.kind === 'container' ? dummy : null;
}

interface Clone {
  runtime: GfxElementRuntime;
  mount: Object3D;
  alpha: { value: number };
  lastPos: [number, number, number];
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
  // A cloned container follows the particle instead of its own keypoints.
  const element: GfxElement = { ...dummy, is_dummy: 0, key_point_set: undefined };

  const zAxis = new THREE.Vector3(0, 0, 1);
  const dir = new THREE.Vector3();
  const sideX = new THREE.Vector3();
  const sideY = new THREE.Vector3();
  const basis = new THREE.Matrix4();

  const spawn = (p: ParticleInstance): Clone => {
    const alpha = { value: 1 };
    const runtime = spawnElementRuntime(element.body, {
      ...opts, element, alpha, siblings: undefined,
      // The emitter's group already carries the GFX scale.
      gfxScale: 1,
      timeSpanSec: undefined,
    });
    const mount = new THREE.Group();
    mount.add(runtime.root);
    object3D.add(mount);
    return { runtime, mount, alpha, lastPos: [p.px, p.py, p.pz] };
  };

  const remove = (clone: Clone) => {
    clone.runtime.dispose();
    clone.mount.removeFromParent();
  };

  // Engine `_build_matrix`: local +Z along the movement.
  const faceMovement = (p: ParticleInstance, { mount, lastPos }: Clone) => {
    dir.set(p.px - lastPos[0], p.py - lastPos[1], p.pz - lastPos[2]);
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
    lastPos[0] = p.px; lastPos[1] = p.py; lastPos[2] = p.pz;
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
      // Clones ignore the emitter's keypoint scale, and the GFX scale too
      // unless the container asks for it; the parent group applies both.
      const parentScale =
        (object3D.parent?.scale.x ?? 1) * (useGfxScale ? 1 : opts.gfxScale);
      for (const p of state.alive) {
        let clone = clones.get(p);
        if (!clone) clones.set(p, clone = spawn(p));
        clone.mount.position.set(p.px, p.py, p.pz);
        clone.mount.scale.setScalar(p.scale / (parentScale || 1));
        if (body.facing) faceMovement(p, clone);
        else clone.mount.quaternion.setFromAxisAngle(zAxis, p.rot);
        clone.alpha.value = p.a * alpha;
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
