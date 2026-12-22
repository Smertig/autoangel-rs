import type * as ThreeModule from 'three';
import type { SmdAction } from 'autoangel';
import type { PreloadedTexture } from '../../gfx-runtime/types';
import type { GfxLike } from '../../gfx-runtime/duration';
import type { HoverCanvasRenderArgs } from '@shared/components/hover-preview/types';
import { resolvePath } from '@shared/util/model-dependencies';
import { ensureThree, getThree } from './three';
import { disposeSkinMeshes, loadAllSkins } from './mesh';
import {
  type BoneScaleData,
  applyBoneScales,
  applyBoneScalesToHierarchy,
  computeFootOffset,
  resetModelRoot,
  readEcmBoneScales,
} from './skeleton';
import { buildAnimationClip, sliceEmbeddedAnimationClip } from './clip';
import { buildAnimEventMap, readCoGfxEvents, EVENT_GFX, type AnimEvent } from './event-map';
import { setupHoverScene } from './hover-scene';
import { disposePreloadedTextures, preloadGfxGraph } from '../../gfx-runtime/preload';
import { createGfxEventScheduler } from '../../gfx-runtime/scheduler';
import { isRenderableKind } from '../../gfx-runtime/registry';
import { ENGINE_PATH_PREFIXES } from '../../gfx/util/resolveEnginePath';
import { createSpawnFromPreloaded, startPersistentGfx, type PersistentGfx } from './gfx-spawn';
import {
  type AnimatedClipsSource,
  loadBonSkeleton,
  pickDefaultClip,
  resolveAnimatedSkinPaths,
  type SkeletonBuildResult,
} from './animated-assets';

type SkelData = SkeletonBuildResult & { footOffset: number };

/**
 * Animated hover preview for ECM: matches the full EcmViewer's first paint
 * — default clip plays on loop with skeleton + skin variants + bone scaling
 * + GFX events firing — minus controls, sound events, and tail/idle
 * cross-fade. Falls back to a static render when the skeleton is missing
 * (some ECMs reference a `.bon` that isn't shipped).
 */
export async function renderEcmHoverPreview(
  args: HoverCanvasRenderArgs,
): Promise<() => void> {
  const { canvas, path, data, pkg, wasm, cancelled } = args;

  await ensureThree();
  const { THREE } = getThree();

  // Pull everything off the wasm-owned ECM in one scope; events stay
  // unfiltered because the default clip name isn't known yet (depends on
  // STCK enumeration further down).
  let smdRelPath: string;
  let additionalSkinPaths: string[];
  let boneScaleInfo: { entries: BoneScaleData[]; isNew: boolean; baseBone: string | undefined } | undefined;
  let allEvents: Map<string, AnimEvent[]>;
  let coGfxEvents: AnimEvent[];
  {
    using ecm = wasm.EcmModel.parse(data);
    smdRelPath = ecm.skinModelPath;
    additionalSkinPaths = [...(ecm.additionalSkins || [])];
    if (ecm.boneScaleCount > 0) boneScaleInfo = readEcmBoneScales(ecm);
    allEvents = buildAnimEventMap(ecm);
    coGfxEvents = readCoGfxEvents(ecm);
  }

  const smdPath = resolvePath(smdRelPath, path);
  const smdData = await pkg.read(smdPath);
  if (!smdData) throw new Error(`SMD not found: ${smdPath}`);
  if (cancelled()) return () => {};

  let smdSkinPaths: string[] = [];
  let smdTcksDir: string | undefined;
  let skelRelPath = '';
  let smdActions: SmdAction[] = [];
  {
    const smd = wasm.parseSmd(smdData);
    smdSkinPaths = smd.skin_paths || [];
    smdTcksDir = smd.tcks_dir ?? undefined;
    skelRelPath = smd.skeleton_path;
    smdActions = smd.actions ?? [];
  }

  // Kick off BON read and skin-path resolution before we know the clip —
  // the BON parse is the slowest serial step otherwise. STCK/GFX fetches
  // depend only on `pickDefaultClip` (sync, skel-independent), so they
  // batch in the same await as skins below.
  const skelPromise = loadBonSkeleton(wasm, pkg, skelRelPath, smdPath, '[ecm-hover]');
  const allSkinPathsPromise = resolveAnimatedSkinPaths({
    pkg, basePath: smdPath, smdSkinPaths, originPath: path, additionalSkinPaths,
  });

  // Embedded-mode dispatch needs the skeleton's `embedded_animation`, so
  // pickDefaultClip can't run before skelPromise resolves. STCK-mode picks
  // are skel-independent but we collapse both branches through the awaited
  // helper for type-safety; the BON parse rarely dwarfs the STCK read so
  // the latency cost is negligible.
  const skelBuilt = await skelPromise;
  if (cancelled()) return () => {};
  const clipPick: AnimatedClipsSource = skelBuilt
    ? pickDefaultClip({
        smdPath,
        smdTcksDir,
        smdActions,
        embeddedAnimation: skelBuilt.embedded_animation ?? null,
        pkg,
      })
    : { kind: 'none' as const, animNames: [], defaultClipName: null };
  const defaultStckPath = clipPick.kind === 'stck' ? clipPick.defaultStckPath : null;
  const defaultAction = clipPick.kind === 'embedded' ? clipPick.defaultAction : null;
  const animEvents: AnimEvent[] = clipPick.defaultClipName
    ? (allEvents.get(clipPick.defaultClipName) ?? []).filter((e) => e.type === EVENT_GFX)
    : [];

  // STCK and GFX preload don't need the skeleton — kick them off now;
  // they may resolve concurrently with the skin reads below.
  const stckPromise: Promise<Uint8Array | null> = defaultStckPath
    ? pkg.read(defaultStckPath)
    : Promise.resolve(null);
  const gfxSeeds = animEvents
    .map((e) => pkg.resolveEngine(e.filePath, ENGINE_PATH_PREFIXES.gfx))
    .filter((p): p is string => p != null);
  const gfxPromise = gfxSeeds.length > 0
    ? preloadGfxGraph({ wasm, pkg, seeds: gfxSeeds })
    : Promise.resolve({ preloadedGfx: new Map(), preloadedTextures: new Map() });

  // Disposes the GFX texture map once it settles — the in-flight bytes from
  // `stckPromise` GC themselves once their promise resolves.
  const cancelDisposePending = (): (() => void) => {
    gfxPromise
      .then((g) => disposePreloadedTextures(g.preloadedTextures as Map<string, PreloadedTexture>))
      .catch(() => { /* preloadGfxGraph swallows internally today; defensive */ });
    return () => {};
  };

  const skel: SkelData | null = skelBuilt ? { ...skelBuilt, footOffset: 0 } : null;
  if (cancelled()) return cancelDisposePending();

  if (skel && boneScaleInfo) {
    applyBoneScales(skel.bones, boneScaleInfo.entries, boneScaleInfo.isNew);
    skel.footOffset = computeFootOffset(
      skel.bones, skel.boneNames, boneScaleInfo.baseBone, skel.tmpRoot,
    );
  }

  const allSkinPaths = await allSkinPathsPromise;
  if (cancelled()) return cancelDisposePending();

  const useSkinning = skel != null && (defaultStckPath != null || defaultAction != null);
  const skinOpts = useSkinning
    ? { skeleton: skel!.skeleton, boneNames: skel!.boneNames }
    : undefined;
  const skinsPromise = loadAllSkins(wasm, pkg, allSkinPaths, skinOpts);

  // Skins, STCK, and GFX preload are independent — slowest single read
  // bounds time-to-first-paint.
  const [perSkin, stckData, gfx] = await Promise.all([skinsPromise, stckPromise, gfxPromise]);
  const preloadedGfx = gfx.preloadedGfx as Map<string, GfxLike>;
  const preloadedTextures = gfx.preloadedTextures as Map<string, PreloadedTexture>;
  if (cancelled()) {
    for (const ms of perSkin) disposeSkinMeshes(ms);
    disposePreloadedTextures(preloadedTextures);
    return () => {};
  }

  let clip: ThreeModule.AnimationClip | null = null;
  if (skel && clipPick.defaultClipName) {
    if (stckData) {
      clip = buildAnimationClip(wasm, stckData, clipPick.defaultClipName, skel.boneNames);
    } else if (defaultAction && skel.embedded_animation) {
      clip = sliceEmbeddedAnimationClip(skel.embedded_animation, defaultAction, skel.boneNames);
    }
  }

  let renderer: ThreeModule.WebGLRenderer | null = null;
  let mixer: ThreeModule.AnimationMixer | null = null;
  let scheduler: ReturnType<typeof createGfxEventScheduler> | null = null;
  let rafId: number | null = null;
  let coGfx: PersistentGfx | null = null;
  let disposed = false;

  const disposeAll = () => {
    disposed = true;
    if (rafId !== null) cancelAnimationFrame(rafId);
    scheduler?.disposeAll();
    coGfx?.dispose();
    mixer?.stopAllAction();
    renderer?.dispose();
    for (const ms of perSkin) disposeSkinMeshes(ms);
    disposePreloadedTextures(preloadedTextures);
  };

  try {
    const allMeshes = perSkin.flat();
    if (allMeshes.length === 0) throw new Error('No meshes built from skin files');

    const group = new THREE.Group();
    if (skel?.footOffset) group.position.y -= skel.footOffset;
    // CoGfx attach to hooks under the bones; a static model needs the bone
    // tree in the scene too.
    if (skel && (useSkinning || coGfxEvents.length > 0)) {
      const rootBones = skel.bones.filter(
        (b: any) => !b.parent || b.parent.type !== 'Bone',
      );
      for (const rb of rootBones) group.add(rb);
      group.add(skel.modelRoot);
      if (clip) resetModelRoot(skel.modelRoot);
    }
    for (const m of allMeshes) group.add(m);

    const gfxRoot = skel?.modelRoot ?? group;

    let action: ThreeModule.AnimationAction | null = null;
    if (clip) {
      mixer = new THREE.AnimationMixer(group);
      action = mixer.clipAction(clip);
      action.loop = THREE.LoopRepeat;
      action.play();
      mixer.update(0); // the camera frames the clip's first pose
    }

    const { scene, camera, renderer: r } = setupHoverScene(THREE, canvas, group);
    renderer = r;

    if (action && animEvents.length > 0) {
      const resolveGfxPath = (p: string) =>
        pkg.resolveEngine(p, ENGINE_PATH_PREFIXES.gfx);
      const localScheduler = createGfxEventScheduler({
        events: animEvents,
        bones: skel!.bones,
        sceneRoot: gfxRoot,
        spawn: createSpawnFromPreloaded({
          three: THREE,
          pkg,
          skel,
          sceneRoot: gfxRoot,
          camera,
          preloadedGfx,
          preloadedTextures,
          isRenderable: (kind) => isRenderableKind(kind),
          kindFilter: () => true,
          lookupEffect: (ev) => {
            const resolved = resolveGfxPath(ev.filePath);
            const fx = resolved ? preloadedGfx.get(resolved) : null;
            return fx && resolved ? { fx, resolved } : null;
          },
          attachRuntime: (rt) => localScheduler.attachRuntime(rt),
        }),
      });
      scheduler = localScheduler;
    }

    const needsBoneScale = skel?.bones.some(
      (b: any) => b.userData.wholeScale || b.userData.lenScale,
    ) ?? false;

    let lastT = 0;
    let lastClipTime = 0;
    const tick = (now: number) => {
      const dt = (now - lastT) / 1000;
      lastT = now;
      mixer?.update(dt);
      if (needsBoneScale) applyBoneScalesToHierarchy(skel!.bones);
      if (scheduler && action) {
        const t = action.time;
        // LoopRepeat resets `time` to 0 on wrap; detect that and notify the
        // scheduler so non-once events become eligible again.
        if (t < lastClipTime) scheduler.onLoop();
        scheduler.tickToClipTime(t);
        scheduler.tickRuntimes(dt);
        lastClipTime = t;
      }
      coGfx?.tick(dt);
      renderer!.render(scene, camera);
      // A static model only needs frames while CoGfx runtimes are alive.
      const animating = mixer != null || (coGfx?.activeCount() ?? 0) > 0;
      rafId = animating ? requestAnimationFrame(tick) : null;
    };
    const startLoop = () => {
      if (rafId !== null || disposed) return;
      lastT = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    renderer.render(scene, camera);
    if (mixer) startLoop();

    if (coGfxEvents.length > 0) {
      // Effects appear once their GFX graph is preloaded; the model is
      // already on screen by then.
      startPersistentGfx({
        three: THREE, wasm, pkg, skel, sceneRoot: gfxRoot, camera,
        events: coGfxEvents, kindFilter: () => true,
      }).then((started) => {
        if (disposed || cancelled()) { started.dispose(); return; }
        coGfx = started;
        startLoop();
      }).catch((e) => console.warn('[ecm-hover] Failed to start CoGfx:', e));
    }

    return disposeAll;
  } catch (e) {
    disposeAll();
    throw e;
  }
}
