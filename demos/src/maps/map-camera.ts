import type * as ThreeModule from 'three';
import type { MapOverview, Vec3 } from './worker-protocol';

const FLIGHT_MS = 450;
/** Farther jumps are instant: flying would cross blocks that are not loaded. */
const MAX_FLIGHT = 1200;
const MAX_PITCH = (89 * Math.PI) / 180;
/** The camera stays this high above the ground, in meters. */
const CLEARANCE = 2;

export interface CameraView {
  eye: Vec3;
  target: Vec3;
}

export interface MapCameraOptions {
  map: MapOverview;
  /** Width of the view divided by its height. */
  aspect: number;
  reducedMotion: boolean;
  requestRender: () => void;
}

/** The camera over a map: its place and direction, flights and movement by keys. */
export class MapCamera {
  readonly object: ThreeModule.PerspectiveCamera;
  private readonly keys = new Set<string>();
  /** Height of the ground wherever it is not loaded yet. */
  unknownGround = 0;
  /** Where to jump as soon as the ground there is loaded. */
  private jump: { x: number; z: number } | null = null;
  private flight: { from: CameraView; to: CameraView; start: number } | null = null;

  constructor(private readonly THREE: typeof ThreeModule, private readonly options: MapCameraOptions) {
    this.object = new THREE.PerspectiveCamera(48, options.aspect, 1, 30000);
    this.object.rotation.order = 'YXZ';
  }

  /** Whether the camera moves by itself. */
  get active(): boolean {
    return this.keys.size > 0 || this.flight !== null;
  }

  /** Turn to the left from the direction of -Z, in radians. */
  get yaw(): number {
    return this.object.rotation.y;
  }

  /** Angle above the horizon, in radians. */
  get pitch(): number {
    return this.object.rotation.x;
  }

  /** The target is on the ground in the middle of the view, or closer when it is too far away. */
  get view(): CameraView {
    const { position } = this.object;
    const direction = this.object.getWorldDirection(new this.THREE.Vector3());
    // What is around the target gets loaded, so it must not go to the horizon.
    const reach = Math.max(300, 2 * this.height);
    const limit = Math.min(3 * reach, reach / Math.hypot(direction.x, direction.z));
    const distance = this.groundDistance(position, direction, limit) ?? limit;
    return { eye: position.toArray(), target: direction.multiplyScalar(distance).add(position).toArray() };
  }

  /** The point whose surroundings are needed first. */
  get destination(): { x: number; z: number } {
    const [x, , z] = this.view.target;
    return this.jump ?? { x, z };
  }

  /** Height above the ground, in meters. */
  get height(): number {
    const { x, y, z } = this.object.position;
    return y - this.groundAt(x, z);
  }

  get focusDistance(): number {
    const { eye, target } = this.view;
    return Math.hypot(target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]);
  }

  /**
   * Height above the ground, from 0 at the lowest to 1 at the highest possible.
   * Equal steps change it by an equal factor, so it is precise near the ground.
   */
  get elevation(): number {
    const { x, y, z } = this.object.position;
    const [low, high] = this.heightLimits(x, z);
    return Math.log((y - low + CLEARANCE) / CLEARANCE) / Math.log((high - low + CLEARANCE) / CLEARANCE);
  }

  /** Move straight up or down, through roofs too. */
  setElevation(elevation: number): void {
    this.interrupt();
    this.releaseKeys();
    const eye = this.object.position.clone();
    const [low, high] = this.heightLimits(eye.x, eye.z);
    eye.y = low - CLEARANCE + CLEARANCE * ((high - low + CLEARANCE) / CLEARANCE) ** elevation;
    this.setPose(eye);
    this.options.requestRender();
  }

  knowsGround(x: number, z: number): boolean {
    return !Number.isNaN(this.loadedGroundAt(x, z));
  }

  /** Advance flights and movement by keys; called before each frame. */
  update(seconds: number): void {
    if (this.jump && this.knowsGround(this.jump.x, this.jump.z)) this.jumpTo(this.jump.x, this.jump.z);
    this.applyFlight();
    this.applyKeys(seconds);
  }

  /** Stop a flight or a jump, because the user moves the camera. */
  interrupt(): void {
    this.jump = null;
    this.flight = null;
  }

  setPose(eye: ThreeModule.Vector3, yaw = this.yaw, pitch = this.pitch): void {
    const { width, length } = this.options.map;
    const margin = Math.max(width, length);
    const clamp = this.THREE.MathUtils.clamp;
    const x = clamp(eye.x, -margin, margin);
    const z = clamp(eye.z, -margin, margin);
    this.object.position.set(x, clamp(eye.y, ...this.heightLimits(x, z)), z);
    this.object.rotation.set(clamp(pitch, -MAX_PITCH, MAX_PITCH), yaw, 0);
    this.object.updateMatrixWorld();
  }

  /** Turn from a given pose around a point, which keeps its place on the screen. */
  orbit(
    pivot: ThreeModule.Vector3, eye: ThreeModule.Vector3, yaw: number, pitch: number, left: number, up: number,
  ): void {
    const { THREE } = this;
    const rotation = (p: number, y: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(p, y, 0, 'YXZ'));
    const nextPitch = THREE.MathUtils.clamp(pitch + up, -MAX_PITCH, MAX_PITCH);
    const offset = eye.clone().sub(pivot)
      .applyQuaternion(rotation(pitch, yaw).invert())
      .applyQuaternion(rotation(nextPitch, yaw + left));
    this.setPose(offset.add(pivot), yaw + left, nextPitch);
  }

  setView(view: CameraView): void {
    this.interrupt();
    this.look(view);
    this.options.requestRender();
  }

  flyTo(view: CameraView): void {
    const from = this.view;
    const distance = Math.hypot(view.target[0] - from.target[0], view.target[2] - from.target[2]);
    if (distance > MAX_FLIGHT || this.options.reducedMotion) {
      this.setView(view);
      return;
    }
    this.interrupt();
    this.flight = { from, to: view, start: performance.now() };
    this.options.requestRender();
  }

  /** Move over a point of the map, keeping the angle and the distance. Waits for the ground there. */
  jumpTo(x: number, z: number): void {
    if (!this.knowsGround(x, z)) {
      this.interrupt();
      this.jump = { x, z };
      this.options.requestRender();
      return;
    }
    const { eye, target } = this.view;
    const y = this.groundAt(x, z) + target[1] - this.groundAt(target[0], target[2]);
    this.setView({
      eye: [x + eye[0] - target[0], y + eye[1] - target[1], z + eye[2] - target[2]],
      target: [x, y, z],
    });
  }

  /** Hold or release a movement key, by `KeyboardEvent.code`. */
  setKey(code: string, pressed: boolean): void {
    if (pressed) this.keys.add(code);
    else this.keys.delete(code);
    this.interrupt();
    this.options.requestRender();
  }

  releaseKeys(): void {
    this.keys.clear();
  }

  /** Distance along a ray to the ground; null when there is none within the limit. */
  groundDistance(origin: ThreeModule.Vector3, direction: ThreeModule.Vector3, limit: number): number | null {
    const { width, cols } = this.options.map;
    const cell = width / (cols - 1);
    const clearance = (t: number) =>
      origin.y + direction.y * t - this.groundAt(origin.x + direction.x * t, origin.z + direction.z * t);
    let above = 0;
    let height = clearance(0);
    while (above < limit) {
      // Far above the ground it cannot be missed by a longer step.
      const next = Math.min(limit, above + Math.max(cell / 2, height / 3));
      height = clearance(next);
      if (height <= 0) {
        let below = next;
        for (let i = 0; i < 20; i++) {
          const middle = (above + below) / 2;
          if (clearance(middle) > 0) above = middle;
          else below = middle;
        }
        return below;
      }
      above = next;
    }
    return null;
  }

  /** The lowest and the highest place of the camera over a point. */
  private heightLimits(x: number, z: number): [number, number] {
    const { width, length } = this.options.map;
    const low = this.groundAt(x, z) + CLEARANCE;
    return [low, Math.max(Math.max(width, length) * 1.3, low + CLEARANCE)];
  }

  /** Height of the ground in low detail. */
  groundAt(x: number, z: number): number {
    const height = this.loadedGroundAt(x, z);
    return Number.isNaN(height) ? this.unknownGround : height;
  }

  private loadedGroundAt(x: number, z: number): number {
    const { heights, rows, cols, width, length } = this.options.map;
    const c = Math.min(cols - 1.001, Math.max(0, (x / width + 0.5) * (cols - 1)));
    const r = Math.min(rows - 1.001, Math.max(0, (z / length + 0.5) * (rows - 1)));
    const i = Math.floor(r) * cols + Math.floor(c);
    const [u, w] = [c % 1, r % 1];
    return (
      (heights[i] * (1 - u) + heights[i + 1] * u) * (1 - w) +
      (heights[i + cols] * (1 - u) + heights[i + cols + 1] * u) * w
    );
  }

  /** Look at a point from the south-west, 32° down. */
  viewOf(target: Vec3, distance: number): CameraView {
    const azimuth = (35 * Math.PI) / 180;
    const pitch = (32 * Math.PI) / 180;
    return {
      target,
      eye: [
        target[0] - Math.sin(azimuth) * Math.cos(pitch) * distance,
        target[1] + Math.sin(pitch) * distance,
        target[2] + Math.cos(azimuth) * Math.cos(pitch) * distance,
      ],
    };
  }

  private look({ eye, target }: CameraView): void {
    const [x, y, z] = target.map((value, k) => value - eye[k]);
    this.setPose(new this.THREE.Vector3(...eye), Math.atan2(-x, -z), Math.atan2(y, Math.hypot(x, z)));
  }

  private applyFlight(): void {
    if (!this.flight) return;
    const { from, to, start } = this.flight;
    const t = Math.min(1, (performance.now() - start) / FLIGHT_MS);
    const eased = 1 - (1 - t) ** 3;
    const mix = (a: Vec3, b: Vec3) => a.map((value, k) => value + (b[k] - value) * eased) as Vec3;
    this.look({ eye: mix(from.eye, to.eye), target: mix(from.target, to.target) });
    if (t === 1) this.flight = null;
  }

  private applyKeys(seconds: number): void {
    if (this.keys.size === 0) return;
    const axis = (plus: string, minus: string) => Number(this.keys.has(plus)) - Number(this.keys.has(minus));
    const eye = this.object.position.clone();
    const fast = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 3 : 1;
    const step = Math.min(150, Math.max(8, this.height * 1.2)) * fast * Math.min(0.05, seconds);

    const [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    const [forward, right] = [axis('KeyW', 'KeyS') * step, axis('KeyD', 'KeyA') * step];
    eye.x += -sin * forward + cos * right;
    eye.y += axis('KeyE', 'KeyQ') * step;
    eye.z += -cos * forward - sin * right;
    this.setPose(eye);
  }
}
