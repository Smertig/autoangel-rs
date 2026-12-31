import type * as ThreeModule from 'three';
import { ENGINE_PATH_PREFIXES } from '@shared/components/gfx/util/resolveEnginePath';
import { type EcmParts, loadModel, type PreloadedModel } from '@shared/components/gfx-runtime/model/load';
import { disposePreloaded, preloadGfxGraph, type PreloadResult } from '@shared/components/gfx-runtime/preload';
import type { GfxEventScheduler } from '@shared/components/gfx-runtime/scheduler';
import { readEcmBoneScales } from '@shared/components/model-viewer/internal/bone-scale';
import { type AnimEvent, EVENT_GFX, readActionEvents, readCoGfxEvents } from '@shared/components/gfx-runtime/event-map';
import { createPreloadedScheduler } from '@shared/components/gfx-runtime/gfx-spawn';
import type { PackageView } from '@shared/package';
import { resolvePath } from '@shared/util/model-dependencies';
import type { AutoangelModule } from '../types/autoangel';
import { actionAt, type ActionMoment, type ActionStep } from './action-timeline';
import { type GameSpace, placeMatrix } from './game-space';
import { modelBounds } from './model-bounds';
import { distanceTo, NearFiles, VIEW_DISTANCE } from './near-files';
import type { ModelKind, ModelPlace } from './worker-protocol';
import { lightByZone } from './zone-light';
import type { LightUniforms } from './zones';

/** The game plays it when a model lacks the action that the map names. */
const DEFAULT_ACTION = '休闲';
/** Start new models for this long in a frame, so that the picture doesn't stop. */
const START_MS = 4;

type Clip = ThreeModule.AnimationClip;

interface Action {
  /** Empty for a model that has neither the action of the map nor the default one: it stands still. */
  steps: ActionStep<Clip>[];
  loops: number;
  events: AnimEvent[];
}

interface Playing {
  /** Bones with effects, in the game's coordinates. */
  root: ThreeModule.Group;
  /** They follow the bones, but are drawn in the scene of the map. */
  meshes: ThreeModule.Mesh[];
  mixer: ThreeModule.AnimationMixer;
  seconds: number;
  /** What the bones show. */
  moment: ActionMoment<Clip> | null;
  /** Effects of the action. */
  events: GfxEventScheduler | null;
  /** All effects. */
  effects: GfxEventScheduler[];
}

/** A model in its place. */
interface Model {
  place: ModelPlace;
  matrix: ThreeModule.Matrix4;
  bounds: ThreeModule.Sphere;
  playing: Playing | null;
}

/** What models from one file share. */
interface ModelFile {
  model: PreloadedModel;
  action: Action;
  /** Effects that play whatever the action. */
  coGfx: AnimEvent[];
  assets: PreloadResult;
  models: Model[];
}

export interface ModelsOptions {
  scene: ThreeModule.Scene;
  space: GameSpace;
  light: LightUniforms;
  kinds: ModelKind[];
  wasm: AutoangelModule;
  pkg: PackageView;
  /** A file has loaded or failed. */
  onChange: () => void;
}

/**
 * Animated models around the camera. Their bones and effects live in the game's coordinates,
 * as their files do. Meshes need the lights and the water of the map, so they are in its scene,
 * inside a group that negates Z: three then turns their front sides and normals right.
 */
export class Models {
  private readonly files: NearFiles<ModelKind, ModelFile>;
  private readonly mirror: ThreeModule.Group;
  private moving = false;

  constructor(private readonly THREE: typeof ThreeModule, private readonly options: ModelsOptions) {
    this.mirror = new THREE.Group();
    this.mirror.scale.z = -1;
    options.scene.add(this.mirror);
    this.files = new NearFiles({
      kinds: options.kinds,
      load: (kind, cancelled) => this.load(kind, cancelled),
      close: (file) => this.close(file),
      onChange: options.onChange,
    });
  }

  /** Number of files being loaded. */
  get pending(): number {
    return this.files.pending;
  }

  /** Whether anything in view moves or is about to appear. */
  get active(): boolean {
    return this.moving;
  }

  /** Advance what the camera sees; called before each frame. */
  update(seconds: number): void {
    const { eye, frustum } = this.options.space;
    // The time since the last frame is long when nothing moved before.
    const step = Math.min(0.1, seconds);
    this.moving = false;
    let starting = 0;
    for (const file of this.files.update(eye.position)) {
      for (const model of file.models) {
        const near = distanceTo(model.place, eye.position) < VIEW_DISTANCE;
        if (!near || !frustum.intersectsSphere(model.bounds)) {
          if (model.playing) this.hide(model.playing);
          if (!near) this.stop(model);
          continue;
        }
        if (!model.playing) {
          this.moving = true;
          if (starting >= START_MS) continue;
          const before = performance.now();
          model.playing = this.start(file, model);
          starting += performance.now() - before;
        }
        this.show(model.playing);
        if (this.play(file.action, model.playing, step)) this.moving = true;
      }
    }
  }

  dispose(): void {
    this.files.dispose();
    this.mirror.removeFromParent();
  }

  private async load({ path, action: name, places }: ModelKind, cancelled: () => boolean): Promise<ModelFile> {
    const { wasm, pkg } = this.options;
    const data = await pkg.read(path);
    if (!data) throw new Error('The archives have no such file');
    const { smd, parts, coGfx, action } = readEcm(wasm, data, path, name);
    const seeds = [...coGfx, ...action.events]
      .map((event) => pkg.resolveEngine(event.filePath, ENGINE_PATH_PREFIXES.gfx))
      .filter((file) => file !== null);
    const loading = [
      loadModel(wasm, pkg, smd, action.steps.map(({ clip }) => clip), parts),
      preloadGfxGraph({ wasm, pkg, seeds, cancelled }),
    ] as const;
    try {
      const [model, assets] = await Promise.all(loading);
      if (!model) throw new Error(`${smd} is missing`);
      // Distorted air is an option of the game.
      for (const gfx of assets.preloadedGfx.values()) gfx.elements = gfx.elements.filter((e) => !e.warp);

      const steps = action.steps.flatMap(({ clip, loops }) => {
        const loaded = model.clips.get(clip);
        return loaded ? [{ clip: loaded, loops }] : [];
      });
      const sample = model.instantiate();
      this.light(sample);
      const bounds = modelBounds(this.THREE, sample, steps.map(({ clip }) => clip));
      return {
        model, assets, coGfx,
        action: { ...action, steps },
        models: places.map((place) => {
          const matrix = placeMatrix(this.THREE, place)
            .scale(new this.THREE.Vector3().setScalar(place.scale));
          return { place, matrix, bounds: bounds.clone().applyMatrix4(matrix), playing: null };
        }),
      };
    } catch (e) {
      // The other part may have loaded, or still be loading.
      loading[0].then((model) => model?.dispose(), () => {});
      loading[1].then(disposePreloaded, () => {});
      throw e;
    }
  }

  /** Copies of a model share its materials. */
  private light(model: ThreeModule.Object3D): void {
    model.traverse((object) => {
      if (!(object as ThreeModule.Mesh).isMesh) return;
      const material = (object as ThreeModule.Mesh).material as ThreeModule.Material;
      const patch = material.onBeforeCompile;
      material.onBeforeCompile = (shader, renderer) => {
        patch.call(material, shader, renderer);
        lightByZone(shader, this.options.light, 1);
      };
    });
  }

  private start({ model, action, coGfx, assets }: ModelFile, { matrix }: Model): Playing {
    const { THREE, options: { space, pkg } } = this;
    const instance = model.instantiate();
    const root = new THREE.Group();
    root.matrixAutoUpdate = false;
    root.matrix.copy(matrix);
    root.add(instance);

    const meshes: ThreeModule.Mesh[] = [];
    const [hooksByName, bonesByName] = [new Map(), new Map()];
    instance.traverse((object) => {
      if ((object as ThreeModule.Mesh).isMesh) meshes.push(object as ThreeModule.Mesh);
      else ((object as ThreeModule.Bone).isBone ? bonesByName : hooksByName).set(object.name, object);
    });
    let skeleton: ThreeModule.Skeleton | undefined;
    for (const mesh of meshes) {
      const skinned = mesh as ThreeModule.SkinnedMesh;
      if (skinned.isSkinnedMesh) {
        // The clone has a copy of the only skeleton for every mesh.
        skinned.skeleton = skeleton ??= skinned.skeleton;
        // The bones alone place the vertices, wherever the mesh is.
        skinned.bindMode = THREE.DetachedBindMode;
      } else {
        mesh.matrixAutoUpdate = false;
        mesh.matrix.copy(matrix);
      }
    }

    const schedule = (events: AnimEvent[]) => createPreloadedScheduler({
      three: THREE, pkg, skel: { hooksByName, bonesByName }, sceneRoot: instance, camera: space.eye,
      preloaded: assets, events,
      kindFilter: (kind) => kind !== 'light', // it would only matter to other scenes
    });
    const events = action.steps.length > 0 && action.events.length > 0 ? schedule(action.events) : null;
    const effects = events ? [events] : [];
    if (coGfx.length > 0) {
      const persistent = schedule(coGfx);
      persistent.tickToClipTime(Infinity);
      effects.push(persistent);
    }
    root.updateMatrixWorld(true);
    // As in the game, copies of a model don't move in step.
    return { root, meshes, mixer: new THREE.AnimationMixer(instance), seconds: Math.random(), moment: null, events, effects };
  }

  /** Returns whether there is something to play further. */
  private play({ steps, loops }: Action, playing: Playing, step: number): boolean {
    const { root, mixer, events, effects, moment: last } = playing;
    const plays = steps.length > 0 && !last?.ended;
    if (plays) {
      playing.seconds += step;
      const moment = playing.moment = actionAt(steps, loops, playing.seconds);
      const action = mixer.clipAction(moment.clip);
      if (last && last.clip !== moment.clip) mixer.clipAction(last.clip).stop();
      action.play().time = moment.seconds;
      mixer.update(0);
      if (events) {
        // As in the game, events that the last frame of a loop or a round steps over are lost;
        // those at the end of a step still start in the next one.
        if (last && last.round !== moment.round) {
          events.disposeAll();
          events.onLoop();
        } else if (last?.step === moment.step && last.loop !== moment.loop) events.onLoop(moment.stepStart);
        events.tickToClipTime(moment.stepStart + moment.seconds);
      }
    }
    for (const effect of effects) effect.tickRuntimes(step);
    const active = plays || effects.some((effect) => effect.activeCount() > 0);
    if (active) root.updateMatrixWorld(true);
    return active;
  }

  private show({ root, meshes, effects }: Playing): void {
    if (meshes[0]?.parent === this.mirror) return;
    this.mirror.add(...meshes);
    if (effects.length > 0) this.options.space.scene.add(root);
  }

  private hide({ root, meshes }: Playing): void {
    this.mirror.remove(...meshes);
    root.removeFromParent();
  }

  private stop(model: Model): void {
    const { playing } = model;
    if (!playing) return;
    this.hide(playing);
    for (const effect of playing.effects) effect.disposeAll();
    for (const mesh of playing.meshes) (mesh as ThreeModule.SkinnedMesh).skeleton?.dispose();
    model.playing = null;
  }

  private close(file: ModelFile): void {
    file.models.forEach((model) => this.stop(model));
    file.model.dispose();
    disposePreloaded(file.assets);
  }
}

/** What a map needs of an ECM file; `name` is the action that it asks for. */
function readEcm(wasm: AutoangelModule, data: Uint8Array, path: string, name: string): {
  smd: string;
  parts: EcmParts;
  coGfx: AnimEvent[];
  action: { steps: ActionStep<string>[]; loops: number; events: AnimEvent[] };
} {
  using ecm = wasm.EcmModel.parse(data);
  const names = Array.from({ length: ecm.combineActionCount }, (_, i) => ecm.combineActionName(i));
  const index = names.indexOf(names.includes(name) ? name : DEFAULT_ACTION);
  return {
    smd: resolvePath(ecm.skinModelPath, path),
    parts: { path, additionalSkins: [...ecm.additionalSkins], boneScales: readEcmBoneScales(ecm) },
    coGfx: readCoGfxEvents(ecm),
    action: index < 0 ? { steps: [], loops: 1, events: [] } : {
      steps: Array.from({ length: ecm.combineActionBaseActionCount(index) }, (_, i) => ({
        clip: ecm.combineActionBaseActionName(index, i) ?? '',
        loops: ecm.combineActionBaseActionLoopCount(index, i) ?? 1,
      })),
      loops: ecm.combineActionLoopCount(index) ?? 1,
      events: readActionEvents(ecm, index).filter(({ type }) => type === EVENT_GFX),
    },
  };
}
