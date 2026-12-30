import type * as ThreeModule from 'three';
import type { GfxEffect, GfxElement } from 'autoangel';
import { ENGINE_PATH_PREFIXES } from '@shared/components/gfx/util/resolveEnginePath';
import { ParticleBatch } from '@shared/components/gfx-runtime/particle/batch';
import { disposePreloaded, preloadGfxGraph, type PreloadResult } from '@shared/components/gfx-runtime/preload';
import { allActiveFinished, elementSkipReason, spawnElementRuntime } from '@shared/components/gfx-runtime/registry';
import type { GfxElementRuntime } from '@shared/components/gfx-runtime/types';
import type { PackageView } from '@shared/package';
import type { AutoangelModule } from '../types/autoangel';
import type { EffectKind, EffectPlace } from './worker-protocol';

/** The game shows effects up to this distance with its best settings, in meters. */
const RADIUS = 260;
/** Effects disappear this many of their sizes away: a candle earlier than a waterfall. */
const SIZES = 100;
/** They fade out over this share of the way there. */
const FADE_SHARE = 0.2;
/** As in the game. */
const FADE_IN_SECONDS = 3;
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
  gfx: GfxEffect;
  elements: GfxElement[];
  assets: PreloadResult;
  effects: Effect[];
  inView: Playing[];
  batches: ParticleBatch[];
}

/** A file since the camera has come near until it leaves. */
interface OpenFile {
  /** Null while it is being loaded or when it failed. */
  loaded: EffectFile | null;
}

export interface EffectsOptions {
  kinds: EffectKind[];
  wasm: AutoangelModule;
  pkg: PackageView;
  /** A file has loaded or failed. */
  onChange: () => void;
}

/**
 * Effects around the camera. They have a scene of their own, which stays in the game's
 * coordinates, as their files do; the camera sees it mirrored.
 */
export class Effects {
  private readonly scene: ThreeModule.Scene;
  private readonly eye: ThreeModule.PerspectiveCamera;
  private readonly frustum: ThreeModule.Frustum;
  /** Files near the camera. */
  private readonly files = new Map<EffectKind, OpenFile>();
  private loading = 0;
  private visible = 0;

  constructor(private readonly THREE: typeof ThreeModule, private readonly options: EffectsOptions) {
    this.scene = new THREE.Scene();
    this.scene.matrixWorldAutoUpdate = false;
    this.frustum = new THREE.Frustum();
    this.eye = new THREE.PerspectiveCamera();
    // three drops the mirroring when it derives the view from this matrix, so `look` sets both.
    this.eye.updateWorldMatrix = this.eye.updateMatrixWorld = () => {};
  }

  /** Number of files being loaded. */
  get pending(): number {
    return this.loading;
  }

  /** Whether any effect is in view. */
  get active(): boolean {
    return this.visible > 0;
  }

  /** Follow the camera and advance what it sees; called before each frame. */
  update(camera: ThreeModule.PerspectiveCamera, seconds: number): void {
    this.look(camera);
    // The time since the last frame is long when nothing moved before.
    const step = Math.min(0.1, seconds);
    this.visible = 0;
    let starting = 0;
    for (const kind of this.options.kinds) {
      if (!kind.places.some((place) => this.distance(place) < RADIUS)) {
        this.close(kind);
        continue;
      }
      if (!this.files.has(kind)) void this.open(kind);
      const file = this.files.get(kind)?.loaded;
      if (!file) continue;
      file.inView = [];
      for (const effect of file.effects) {
        const distance = this.distance(effect.place);
        if (distance >= effect.reach || !this.frustum.intersectsSphere(effect.bounds)) {
          effect.playing?.root.removeFromParent();
          if (distance >= RADIUS) this.stop(effect);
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
    }
  }

  /** Draw over the finished frame, whose depth is still there. */
  render(renderer: ThreeModule.WebGLRenderer): void {
    if (!this.active) return;
    this.scene.updateMatrixWorld();
    for (const { loaded } of this.files.values()) if (loaded) this.batch(loaded);
    const { autoClear } = renderer;
    renderer.autoClear = false;
    renderer.render(this.scene, this.eye);
    renderer.autoClear = autoClear;
  }

  dispose(): void {
    for (const kind of [...this.files.keys()]) this.close(kind);
  }

  private look(camera: ThreeModule.PerspectiveCamera): void {
    const { eye, THREE } = this;
    // This also swaps the front and back of surfaces, but those of effects all have two sides.
    const mirror = new THREE.Matrix4().makeScale(1, 1, -1);
    camera.updateMatrixWorld();
    eye.matrixWorld.multiplyMatrices(mirror, camera.matrixWorld);
    eye.matrixWorldInverse.multiplyMatrices(camera.matrixWorldInverse, mirror);
    eye.projectionMatrix.copy(camera.projectionMatrix);
    eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    eye.position.setFromMatrixPosition(eye.matrixWorld);
    this.frustum.setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse),
    );
  }

  private distance({ pos: [x, y, z] }: EffectPlace): number {
    const { position } = this.eye;
    return Math.hypot(x - position.x, y - position.y, z - position.z);
  }

  private async open(kind: EffectKind): Promise<void> {
    const { wasm, pkg, onChange } = this.options;
    const file: OpenFile = { loaded: null };
    this.files.set(kind, file);
    const path = pkg.resolveEngine(kind.path, ENGINE_PATH_PREFIXES.gfx);
    if (!path) {
      console.warn('[maps] Effect is missing:', kind.path);
      return;
    }
    this.loading++;
    // The camera may have left meanwhile, and even come back, which loads the file anew.
    const cancelled = () => this.files.get(kind) !== file;
    try {
      const assets = await preloadGfxGraph({ wasm, pkg, seeds: [path], cancelled });
      const gfx = assets.preloadedGfx.get(path) as GfxEffect | undefined;
      if (cancelled() || !gfx) {
        disposePreloaded(assets);
        return;
      }
      file.loaded = {
        gfx,
        assets,
        // Lights would only matter to other scenes, and distorted air is an option of the game.
        elements: gfx.elements.filter((e) => !elementSkipReason(e) && !e.warp && e.body.kind !== 'light'),
        effects: kind.places.map((place) => this.place(gfx, place)),
        inView: [],
        batches: [],
      };
    } catch (e) {
      // The file stays registered while in view, so it is not requested in a loop.
      console.warn('[maps] Effect failed:', kind.path, e);
    } finally {
      this.loading--;
      onChange();
    }
  }

  private place(gfx: GfxEffect, place: EffectPlace): Effect {
    const { THREE } = this;
    const [up, dir] = [new THREE.Vector3(...place.up), new THREE.Vector3(...place.dir)];
    const matrix = new THREE.Matrix4().makeBasis(up.clone().cross(dir), up, dir).setPosition(...place.pos);
    const bounds = new THREE.Sphere(undefined, Infinity);
    // Older files have no flag, and the engine uses their box. The box includes `default_scale`.
    if (gfx.aabb_min && gfx.aabb_max && (gfx.use_aabb || gfx.version < 53)) {
      new THREE.Box3(new THREE.Vector3(...gfx.aabb_min), new THREE.Vector3(...gfx.aabb_max))
        .getBoundingSphere(bounds);
      bounds.applyMatrix4(new THREE.Matrix4().makeScale(place.scale, place.scale, place.scale).premultiply(matrix));
    }
    return { place, matrix, bounds, reach: Math.min(RADIUS, SIZES * bounds.radius), playing: null };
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
      camera: this.eye,
      ...assets,
    }));
    root.add(...runtimes.map((runtime) => runtime.root));
    root.updateMatrixWorld();
    const particles: ThreeModule.InstancedMesh[] = [];
    root.traverse((object) => {
      if (!(object as ThreeModule.InstancedMesh).isInstancedMesh) return;
      object.layers.disableAll(); // drawn by a batch
      particles.push(object as ThreeModule.InstancedMesh);
    });
    return { root, runtimes, particles, opacity, seconds: 0 };
  }

  private play({ gfx, inView }: EffectFile, effect: Effect, playing: Playing, distance: number, step: number): void {
    const { root, runtimes, opacity } = playing;
    if (!root.parent) this.scene.add(root);
    inView.push(playing);
    playing.seconds += step;
    // The engine's fading by distance replaces the opacity of the place.
    const own = gfx.fade_by_dist
      ? Math.max(0, Math.min(1, (gfx.fade_end - distance) / (gfx.fade_end - gfx.fade_start)))
      : effect.place.alpha;
    opacity.value = gfx.default_alpha * own
      * Math.min(1, playing.seconds / FADE_IN_SECONDS)
      * Math.min(1, (1 - distance / effect.reach) / FADE_SHARE);
    for (const runtime of runtimes) runtime.tick(step);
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
        this.scene.add(batch.mesh);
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

  private close(kind: EffectKind): void {
    const file = this.files.get(kind)?.loaded;
    this.files.delete(kind);
    if (!file) return;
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
