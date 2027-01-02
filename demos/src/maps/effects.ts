import type * as ThreeModule from 'three';
import type { GfxEffect, GfxElement } from 'autoangel';
import { ENGINE_PATH_PREFIXES } from '@shared/components/gfx/util/resolveEnginePath';
import { ParticleBatch } from '@shared/components/gfx-runtime/particle/batch';
import { disposePreloaded, preloadGfxGraph, type PreloadResult } from '@shared/components/gfx-runtime/preload';
import { allActiveFinished, elementSkipReason, spawnElementRuntime } from '@shared/components/gfx-runtime/registry';
import type { GfxElementRuntime } from '@shared/components/gfx-runtime/types';
import type { PackageView } from '@shared/package';
import type { AutoangelModule } from '../types/autoangel';
import { effectKey } from './effect-kinds';
import { type GameSpace, placeMatrix } from './game-space';
import { distanceTo, NearFiles, VIEW_DISTANCE } from './near-files';
import type { EffectKind, EffectPlace } from './worker-protocol';

/** Effects disappear this many of their sizes away: a candle earlier than a waterfall. */
const SIZES = 100;
/** They fade out over this share of the way there. */
const FADE_SHARE = 0.2;
/** As in the game, also when day and night change. */
const FADE_SECONDS = 3;
/** Start new effects for this long in a frame, so that the picture doesn't stop. */
const START_MS = 4;

interface Playing {
  root: ThreeModule.Group;
  runtimes: GfxElementRuntime[];
  /** In the same order in all effects from one file. */
  particles: ThreeModule.InstancedMesh[];
  opacity: { value: number };
  seconds: number;
}

/** An effect in its place. */
interface Effect {
  place: EffectPlace;
  matrix: ThreeModule.Matrix4;
  bounds: ThreeModule.Sphere;
  /** Not visible from farther away. */
  reach: number;
  playing: Playing | null;
}

/** What effects from one file share. */
interface EffectFile {
  kind: EffectKind;
  gfx: GfxEffect;
  elements: GfxElement[];
  assets: PreloadResult;
  /** Of `places`. */
  effects: Effect[];
  /** What `effects` are made from: the map may have other ones since then. */
  places: EffectPlace[];
  inView: Playing[];
  batches: ParticleBatch[];
}

export interface EffectsOptions {
  space: GameSpace;
  /** From 0 by day to 1 at night. */
  night: ThreeModule.IUniform<number>;
  kinds: EffectKind[];
  wasm: AutoangelModule;
  pkg: PackageView;
  /** A file has loaded or failed. */
  onChange: () => void;
}

/** Effects around the camera. */
export class Effects {
  private readonly files: NearFiles<EffectKind, EffectFile>;
  private visible = 0;
  /** Opacity by `EffectKind.time`. */
  private readonly presence = [1, 0, 1];

  constructor(private readonly THREE: typeof ThreeModule, private readonly options: EffectsOptions) {
    this.files = new NearFiles({
      kinds: options.kinds,
      key: effectKey,
      load: (kind, cancelled) => this.load(kind, cancelled),
      close: (file) => this.close(file),
      onChange: options.onChange,
    });
  }

  /** Number of files being loaded. */
  get pending(): number {
    return this.files.pending;
  }

  /** Show other effects. Those that stay, also in another place, go on playing. */
  setKinds(kinds: EffectKind[]): void {
    this.files.setKinds(kinds);
  }

  /** Whether any effect is in view. */
  get active(): boolean {
    return this.visible > 0;
  }

  /** Advance what the camera sees; called before each frame. */
  update(seconds: number): void {
    const { eye, frustum } = this.options.space;
    // The time since the last frame is long when nothing moved before.
    const step = Math.min(0.1, seconds);
    // As in the game, effects of the day and of the night replace each other halfway.
    const dark = this.options.night.value > 0.5;
    [!dark, dark].forEach((on, time) => {
      const change = step / FADE_SECONDS;
      this.presence[time] = Math.max(0, Math.min(1, this.presence[time] + (on ? change : -change)));
    });
    this.visible = 0;
    let starting = 0;
    for (const file of this.files.update(eye.position, ({ time }) => this.presence[time] > 0)) {
      if (file.places !== file.kind.places) this.arrange(file);
      file.inView = [];
      for (const effect of file.effects) {
        const distance = distanceTo(effect.place, eye.position);
        if (distance >= effect.reach || !frustum.intersectsSphere(effect.bounds)) {
          effect.playing?.root.removeFromParent();
          if (distance >= VIEW_DISTANCE) this.stop(effect);
          continue;
        }
        this.visible++;
        if (!effect.playing && starting < START_MS) {
          const before = performance.now();
          effect.playing = this.start(file, effect);
          starting += performance.now() - before;
        }
        if (effect.playing) this.play(file, effect, effect.playing, distance, step);
      }
      this.batch(file);
    }
  }

  dispose(): void {
    this.files.dispose();
  }

  private async load(kind: EffectKind, cancelled: () => boolean): Promise<EffectFile | null> {
    const { wasm, pkg } = this.options;
    const path = pkg.resolveEngine(kind.path, ENGINE_PATH_PREFIXES.gfx);
    if (!path) {
      console.warn('[maps] Effect is missing:', kind.path);
      return null;
    }
    const assets = await preloadGfxGraph({ wasm, pkg, seeds: [path], cancelled });
    const gfx = assets.preloadedGfx.get(path) as GfxEffect | undefined;
    if (!gfx) {
      disposePreloaded(assets);
      return null;
    }
    return {
      kind,
      gfx,
      assets,
      // Lights would only matter to other scenes, and distorted air is an option of the game.
      elements: gfx.elements.filter((e) => !elementSkipReason(e) && !e.warp && e.body.kind !== 'light'),
      // The first update places the effects.
      effects: [],
      places: [],
      inView: [],
      batches: [],
    };
  }

  /** Put the effects of a file where the map has them now. */
  private arrange(file: EffectFile): void {
    const before = new Map(file.effects.map((effect) => [effect.place.id, effect]));
    file.places = file.kind.places;
    file.effects = file.places.map((place) => {
      const old = before.get(place.id);
      before.delete(place.id);
      // While one is dragged, the others keep their vectors. Edits don't change anything but these.
      if (old && (['pos', 'dir', 'up'] as const).every((key) => old.place[key] === place[key])) return old;
      const effect = this.place(file.gfx, place);
      if (old?.playing) {
        effect.playing = old.playing;
        effect.playing.root.matrix.copy(effect.matrix);
      }
      return effect;
    });
    before.forEach((effect) => this.stop(effect));
  }

  private place(gfx: GfxEffect, place: EffectPlace): Effect {
    const { THREE } = this;
    const matrix = placeMatrix(THREE, place);
    const bounds = new THREE.Sphere(undefined, Infinity);
    // Older files have no flag, and the engine uses their box. The box includes `default_scale`.
    if (gfx.aabb_min && gfx.aabb_max && (gfx.use_aabb || gfx.version < 53)) {
      new THREE.Box3(new THREE.Vector3(...gfx.aabb_min), new THREE.Vector3(...gfx.aabb_max))
        .getBoundingSphere(bounds);
      bounds.applyMatrix4(new THREE.Matrix4().makeScale(place.scale, place.scale, place.scale).premultiply(matrix));
    }
    return { place, matrix, bounds, reach: Math.min(VIEW_DISTANCE, SIZES * bounds.radius), playing: null };
  }

  private start({ gfx, elements, assets }: EffectFile, { place, matrix }: Effect): Playing {
    const { THREE } = this;
    const root = new THREE.Group();
    root.matrixAutoUpdate = false;
    root.matrix.copy(matrix);
    const opacity = { value: 0 };
    const runtimes = elements.map((element) => spawnElementRuntime(element.body, {
      three: THREE,
      gfxScale: place.scale * gfx.default_scale,
      gfxSpeed: place.speed * gfx.play_speed,
      timeSpanSec: undefined,
      alpha: opacity,
      pkg: this.options.pkg,
      element,
      siblings: gfx.elements,
      camera: this.options.space.eye,
      ...assets,
    }));
    root.add(...runtimes.map((runtime) => runtime.root));
    root.updateMatrixWorld(true);
    const particles: ThreeModule.InstancedMesh[] = [];
    root.traverse((object) => {
      if (!(object as ThreeModule.InstancedMesh).isInstancedMesh) return;
      object.layers.disableAll(); // drawn by a batch
      particles.push(object as ThreeModule.InstancedMesh);
    });
    return { root, runtimes, particles, opacity, seconds: 0 };
  }

  private play({ kind, gfx, inView }: EffectFile, effect: Effect, playing: Playing, distance: number, step: number): void {
    const { root, runtimes, opacity } = playing;
    if (!root.parent) this.options.space.scene.add(root);
    inView.push(playing);
    playing.seconds += step;
    // The engine's fading by distance replaces the opacity of the place.
    const own = gfx.fade_by_dist
      ? Math.max(0, Math.min(1, (gfx.fade_end - distance) / (gfx.fade_end - gfx.fade_start)))
      : effect.place.alpha;
    opacity.value = gfx.default_alpha * own * this.presence[kind.time]
      * Math.min(1, playing.seconds / FADE_SECONDS)
      * Math.min(1, (1 - distance / effect.reach) / FADE_SHARE);
    for (const runtime of runtimes) runtime.tick(step);
    root.updateMatrixWorld(true);
    if (!allActiveFinished(runtimes)) return;
    // It starts over, unless it is over at once because there is nothing to show.
    if (playing.seconds === step) effect.reach = 0;
    inView.pop();
    this.stop(effect);
  }

  private batch(file: EffectFile): void {
    const count = file.inView[0]?.particles.length ?? file.batches.length;
    for (let i = 0; i < count; i++) {
      const sources = file.inView.filter(({ particles, root }) => isShown(particles[i], root))
        .map(({ particles }) => particles[i]);
      const needed = sources.reduce((sum, mesh) => sum + mesh.count, 0);
      let batch: ParticleBatch | undefined = file.batches[i];
      if (needed > (batch?.capacity ?? 0)) {
        batch?.dispose();
        batch = file.batches[i] = new ParticleBatch(this.THREE, sources[0], needed * 2);
        this.options.space.scene.add(batch.mesh);
      }
      batch?.write(sources);
    }
  }

  private stop(effect: Effect): void {
    if (!effect.playing) return;
    const { root, runtimes } = effect.playing;
    for (const runtime of runtimes) runtime.dispose();
    root.removeFromParent();
    effect.playing = null;
  }

  private close(file: EffectFile): void {
    file.effects.forEach((effect) => this.stop(effect));
    file.batches.forEach((batch) => batch.dispose());
    disposePreloaded(file.assets);
  }
}

/** Whether nothing hides `object`, and it is still in `root`. */
function isShown(object: ThreeModule.Object3D, root: ThreeModule.Object3D): boolean {
  for (let o: ThreeModule.Object3D | null = object; o?.visible; o = o.parent) if (o === root) return true;
  return false;
}
