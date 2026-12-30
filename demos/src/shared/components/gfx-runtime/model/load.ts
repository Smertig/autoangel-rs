import type { AnimationClip, Object3D } from 'three';
import { loadBonSkeleton, resolveAnimatedSkinPaths } from '../../model-viewer/internal/animated-assets';
import { type BoneScaleInfo, scaleSkeleton } from '../../model-viewer/internal/bone-scale';
import { buildAnimationClip, sliceEmbeddedAnimationClip } from '../../model-viewer/internal/clip';
import { disposeSkinMeshes, loadAllSkins } from '../../model-viewer/internal/mesh';
import { getThree } from '../../model-viewer/internal/three';
import { resolveRelative } from '@shared/util/model-dependencies';
import type { AutoangelModule } from '../../../../types/autoangel';
import type { PackageView } from '@shared/package';

/** A model ready to be drawn by any number of GFX elements at once. */
export interface PreloadedModel {
  /** Actions by name; only those the elements ask for. */
  readonly clips: ReadonlyMap<string, AnimationClip>;
  /** A copy with bones of its own. Geometry and textures stay shared. */
  instantiate(): Object3D;
  dispose(): void;
}

/** What an ECM file adds to its SMD. */
export interface EcmParts {
  path: string;
  additionalSkins: string[];
  boneScales: BoneScaleInfo | undefined;
}

/** Load the SMD at `path` with its skeleton, skins and the named `actions`. */
export async function loadModel(
  wasm: AutoangelModule, pkg: PackageView, path: string, actions: Iterable<string>, ecm?: EcmParts,
): Promise<PreloadedModel | null> {
  const { THREE } = getThree();
  const data = await pkg.read(path);
  if (!data) return null;
  const smd = wasm.parseSmd(data);
  const [skel, skinPaths, { clone }] = await Promise.all([
    loadBonSkeleton(wasm, pkg, smd.skeleton_path, path, '[gfx-runtime]'),
    resolveAnimatedSkinPaths({
      pkg, basePath: path, smdSkinPaths: smd.skin_paths,
      originPath: ecm?.path, additionalSkinPaths: ecm?.additionalSkins,
    }),
    import('three/addons/utils/SkeletonUtils.js'),
  ]);

  const clips = new Map<string, AnimationClip>();
  const readClip = async (name: string): Promise<AnimationClip | null> => {
    const action = smd.actions.find((x) => x.name === name);
    if (skel && action?.tck_file) {
      const dir = smd.tcks_dir ? `${smd.tcks_dir}/` : '';
      const stck = await pkg.read(resolveRelative(path, dir + action.tck_file));
      return stck && buildAnimationClip(wasm, stck, name, skel.boneNames);
    }
    if (skel?.embedded_animation && action) {
      return sliceEmbeddedAnimationClip(skel.embedded_animation, action, skel.boneNames);
    }
    return null;
  };
  // A broken action leaves the model at rest.
  const loadClip = async (name: string) => {
    try {
      const clip = await readClip(name);
      if (clip) clips.set(name, clip);
      else console.warn('[gfx-runtime] model action not loaded:', path, name);
    } catch (e) {
      console.warn('[gfx-runtime] model action failed:', path, name, e);
    }
  };
  const [skins] = await Promise.all([
    loadAllSkins(wasm, pkg, skinPaths, skel ?? undefined),
    ...[...actions].map(loadClip),
  ]);

  const meshes = skins.flat();
  // Bones that no action moves stay where the engine rests them.
  skel?.poseAtRest();
  const template: Object3D = skel?.tmpRoot ?? new THREE.Group();
  if (skel && ecm?.boneScales) {
    const { footOffset, scaleClip } = scaleSkeleton(skel, ecm.boneScales);
    for (const clip of clips.values()) scaleClip(clip);
    template.position.y -= footOffset;
  }
  for (const mesh of meshes) {
    mesh.frustumCulled = false; // bones move it out of its initial bounds
    template.add(mesh);
  }
  return {
    clips,
    instantiate: () => clone(template),
    dispose: () => disposeSkinMeshes(meshes),
  };
}
