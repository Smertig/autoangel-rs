import type { AnimationMixer, Material, MeshBasicMaterial, MeshStandardMaterial, SkinnedMesh } from 'three';
import { argbChannels } from '../../gfx/util/argb';
import { ENGINE_PATH_PREFIXES } from '../../gfx/util/resolveEnginePath';
import { createAnimatedGroupPair } from '../animated-group';
import { decalBlendingProps } from '../decal/blend';
import { keyPointsDurationSec, type DurationContext, type DurationElement } from '../duration';
import { createNoopRuntime } from '../noop';
import { writeStoredColors } from '../shader-patch';
import type { ElementBody } from '../../gfx/types';
import type { GfxElementRuntime, SpawnOpts } from '../types';

type ModelBody = Extract<ElementBody, { kind: 'model' }>;

/** The client's alpha test: `AlphaRef` 84 of 255. */
const ALPHA_REF = 84 / 255;

export function computeModelDurationSec(el: DurationElement, _ctx: DurationContext): number {
  return keyPointsDurationSec(el);
}

/**
 * Runtime for models (type 160), mirrors `A3DGFXModel`. The model plays its
 * action `loops` times and then holds the last frame; without an action it
 * stays at rest. The engine lights it like the world around; here it is drawn
 * in its full brightness, as the other elements are.
 */
export function spawnModelRuntime(body: ModelBody, opts: SpawnOpts): GfxElementRuntime {
  const { element, three: THREE } = opts;
  const path = opts.pkg.resolveEngine(body.model_path, ENGINE_PATH_PREFIXES.models);
  const model = path ? opts.preloadedModels?.get(path) : null;
  if (!model) {
    console.warn('[gfx-runtime] model not preloaded:', body.model_path);
    return createNoopRuntime(THREE);
  }

  const { outer, animated, animator } = createAnimatedGroupPair(opts);
  const instance = model.instantiate();
  animated.add(instance);

  const materials: MeshBasicMaterial[] = [];
  const skinned: SkinnedMesh[] = [];
  instance.traverse((o) => {
    const mesh = o as SkinnedMesh;
    if (!mesh.isMesh) return;
    const { map } = mesh.material as MeshStandardMaterial;
    if (map) map.colorSpace = THREE.NoColorSpace; // as in `loadParticleTexture`
    const material = new THREE.MeshBasicMaterial({
      map,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: body.write_z ?? false,
      alphaTest: body.alpha_cmp ? ALPHA_REF : 0,
      ...decalBlendingProps(element.src_blend, element.dest_blend, THREE),
    });
    writeStoredColors(material);
    mesh.material = material as Material;
    materials.push(material);
    if (mesh.isSkinnedMesh) skinned.push(mesh);
  });

  const clip = model.clips.get(body.model_act_name ?? '');
  const loops = body.loops ?? 1;
  let mixer: AnimationMixer | null = null;
  if (clip) {
    mixer = new THREE.AnimationMixer(instance) as AnimationMixer;
    const action = mixer.clipAction(clip);
    action.setLoop(THREE.LoopRepeat, loops < 0 ? Infinity : Math.max(1, loops));
    action.clampWhenFinished = true;
    action.play();
    mixer.update(0);
  }

  let elapsed = 0;
  let elapsedMs = 0;
  return {
    root: outer,
    tick(dt) {
      elapsed += dt;
      elapsedMs += dt * opts.gfxSpeed * 1000;
      const sample = animator?.tickTo(elapsedMs, animated);
      const [r, g, b, a] = argbChannels(sample?.color ?? 0xffffffff);
      for (const material of materials) {
        material.color.setRGB(r, g, b);
        material.opacity = Math.min(1, a * (opts.alpha?.value ?? 1));
      }
      mixer?.update(dt * opts.gfxSpeed);
    },
    dispose() {
      mixer?.stopAllAction();
      for (const material of materials) material.dispose();
      for (const mesh of skinned) mesh.skeleton.dispose();
      outer.removeFromParent();
    },
    finished: () => (animator?.finished() ?? false)
      || (opts.timeSpanSec !== undefined && elapsed >= opts.timeSpanSec),
  };
}
