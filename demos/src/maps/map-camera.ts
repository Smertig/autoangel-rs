import type * as ThreeModule from 'three';
import type { OrbitControls as OrbitControlsCtor } from 'three/addons/controls/OrbitControls.js';
import type { Viewer } from '@shared/components/model-viewer/internal/viewer';
import type { MapOverview, Vec3 } from './worker-protocol';

const FLIGHT_MS = 450;
/** Farther jumps are instant: flying would cross blocks that are not loaded. */
const MAX_FLIGHT = 1200;

export interface CameraView {
  eye: Vec3;
  target: Vec3;
}

/** The camera over a map: moved by pointer, keys and flights, it follows the terrain. */
export class MapCamera {
  readonly object: ThreeModule.PerspectiveCamera;
  private readonly keys = new Set<string>();
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  private lastGround = 0;
  private flight: { from: CameraView; to: CameraView; start: number } | null = null;

  constructor(
    private readonly THREE: typeof ThreeModule,
    OrbitControls: typeof OrbitControlsCtor,
    private readonly viewer: Viewer,
    container: HTMLElement,
    private readonly map: MapOverview,
  ) {
    this.object = new THREE.PerspectiveCamera(
      48, (container.clientWidth || 1) / (container.clientHeight || 1), 1, 30000,
    );
    viewer.camera = this.object;
    const controls = new OrbitControls(this.object, viewer.renderer.domElement);
    controls.screenSpacePanning = false;
    controls.enableDamping = !this.reducedMotion.matches;
    controls.dampingFactor = 0.12;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minDistance = 4;
    controls.maxDistance = Math.max(map.width, map.length) * 1.3;
    controls.mouseButtons = {
      LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE,
    };
    controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    controls.addEventListener('start', () => { this.flight = null; });
    viewer.setControls(controls);
    viewer.isAuxAnimating = () => this.keys.size > 0 || this.flight !== null;
  }

  get view(): CameraView {
    return { eye: this.object.position.toArray(), target: this.viewer.controls.target.toArray() };
  }

  /** Advance flights and movement by keys; called before each frame. */
  update(): void {
    this.applyFlight();
    this.applyKeys();
    this.followGround();
  }

  setView({ eye, target }: CameraView): void {
    this.flight = null;
    this.object.position.set(...eye);
    this.viewer.controls.target.set(...target);
    this.lastGround = this.groundAt(target[0], target[2]);
    this.viewer.requestRender();
  }

  flyTo(view: CameraView): void {
    const from = this.view;
    const distance = Math.hypot(view.target[0] - from.target[0], view.target[2] - from.target[2]);
    if (distance > MAX_FLIGHT || this.reducedMotion.matches) {
      this.setView(view);
      return;
    }
    this.flight = { from, to: view, start: performance.now() };
    this.viewer.requestRender();
  }

  /** Move over a point of the map, keeping the angle and the distance. */
  jumpTo(x: number, z: number): void {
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
    this.flight = null;
    this.viewer.requestRender();
  }

  releaseKeys(): void {
    this.keys.clear();
  }

  private groundAt(x: number, z: number): number {
    const { heights, rows, cols, width, length } = this.map;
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

  private applyFlight(): void {
    if (!this.flight) return;
    const { from, to, start } = this.flight;
    const t = Math.min(1, (performance.now() - start) / FLIGHT_MS);
    const eased = 1 - (1 - t) ** 3;
    const mix = (a: Vec3, b: Vec3) => a.map((value, k) => value + (b[k] - value) * eased) as Vec3;
    this.object.position.set(...mix(from.eye, to.eye));
    this.viewer.controls.target.set(...mix(from.target, to.target));
    this.lastGround = this.groundAt(this.viewer.controls.target.x, this.viewer.controls.target.z);
    if (t === 1) this.flight = null;
  }

  private applyKeys(): void {
    if (this.keys.size === 0) return;
    const { THREE, object: camera } = this;
    const { target } = this.viewer.controls;
    const axis = (plus: string, minus: string) => Number(this.keys.has(plus)) - Number(this.keys.has(minus));
    const distance = camera.position.distanceTo(target);
    const fast = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 3 : 1;
    const step = Math.min(150, Math.max(4, distance * 0.65)) * fast * Math.min(0.05, this.viewer.lastDt);

    const forward = new THREE.Vector3().subVectors(target, camera.position).setY(0).normalize();
    const right = new THREE.Vector3(-forward.z, 0, forward.x);
    const move = forward.multiplyScalar(axis('KeyW', 'KeyS')).addScaledVector(right, axis('KeyD', 'KeyA'));
    move.y = axis('KeyE', 'KeyQ');
    move.multiplyScalar(step);
    camera.position.add(move);
    target.add(move);
  }

  /** Raise and lower the camera with the terrain it moves over, and keep it above ground. */
  private followGround(): void {
    const { target } = this.viewer.controls;
    const ground = this.groundAt(target.x, target.z);
    const change = ground - this.lastGround;
    this.lastGround = ground;
    target.y += change;
    const { position } = this.object;
    position.y = Math.max(position.y + change, this.groundAt(position.x, position.z) + 2);
  }
}
