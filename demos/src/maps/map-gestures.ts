import type * as ThreeModule from 'three';
import type { MapCamera } from './map-camera';

/** A full turn takes a drag as long as the height of the view. */
const TURN = 2 * Math.PI;
/** How much closer 100 units of the wheel, one notch of most mice, bring the camera. */
const NOTCH = 0.85;
/** Near a surface the wheel still moves by meters, so that it can pass through walls. */
const MIN_ZOOM_DISTANCE = 10;
/** Share of the remaining wheel movement that is left after a second. */
const ZOOM_DECAY = 1e-6;
/** A grabbed point goes at most this many times farther when dragged to the horizon. */
const MAX_STRETCH = 2;

interface Point {
  x: number;
  y: number;
}

interface Gesture {
  type: 'move' | 'turn' | 'pinch';
  /** The place on the map that the gesture holds. */
  anchor: ThreeModule.Vector3;
  eye: ThreeModule.Vector3;
  yaw: number;
  pitch: number;
  /** Pointers by ID as they were at the start. */
  start: Map<number, Point>;
}

function middleOf(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** The left button moves the map; the others, or the left one with a modifier, turn it. */
function gestureType(e: PointerEvent): 'move' | 'turn' {
  if (e.pointerType === 'touch') return 'move';
  return (e.buttons & ~1) !== 0 || e.ctrlKey || e.metaKey || e.shiftKey ? 'turn' : 'move';
}

/**
 * Moves the camera so that the place under the pointer stays under it: dragging pulls it,
 * turning goes around it, the wheel and a pinch come closer to it.
 */
export class MapGestures {
  private readonly pointers = new Map<number, Point>();
  private readonly listeners = new AbortController();
  private gesture: Gesture | null = null;
  /** Where a gesture or the wheel has left the camera; elsewhere, something else moved it. */
  private readonly left: ThreeModule.Vector3;
  /** Wheel units not applied yet, and where they lead. */
  private wheel: { units: number; anchor: ThreeModule.Vector3; at: Point } | null = null;

  constructor(
    private readonly THREE: typeof ThreeModule,
    private readonly element: HTMLElement,
    private readonly camera: MapCamera,
    /** What a ray from the camera meets first; null for the sky. */
    private readonly surface: (ray: ThreeModule.Ray) => ThreeModule.Vector3 | null,
    private readonly options: { smooth: boolean; requestRender: () => void },
  ) {
    this.left = new THREE.Vector3();
    const { signal } = this.listeners;
    element.addEventListener('pointerdown', this.handleDown, { signal });
    element.addEventListener('pointermove', this.handleMove, { signal });
    element.addEventListener('pointerup', this.handleUp, { signal });
    element.addEventListener('pointercancel', this.handleUp, { signal });
    element.addEventListener('lostpointercapture', this.handleUp, { signal });
    element.addEventListener('wheel', this.handleWheel, { signal, passive: false });
    element.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
  }

  /** Whether the camera still moves by the wheel. */
  get active(): boolean {
    return this.wheel !== null;
  }

  dispose(): void {
    this.listeners.abort();
  }

  /** Apply the wheel smoothly; called before each frame. */
  update(seconds: number): void {
    if (this.wheel && this.movedElsewhere()) this.wheel = null;
    const { wheel } = this;
    if (!wheel) return;
    let units = this.options.smooth ? wheel.units * (1 - ZOOM_DECAY ** Math.min(0.05, seconds)) : wheel.units;
    if (Math.abs(wheel.units - units) < 1) units = wheel.units;
    wheel.units -= units;

    const eye = this.camera.object.position.clone();
    const toAnchor = wheel.anchor.clone().sub(eye);
    const distance = toAnchor.length();
    const step = (1 - NOTCH ** (units / 100)) * Math.max(distance, MIN_ZOOM_DISTANCE);
    this.camera.setPose(eye.addScaledVector(toAnchor.normalize(), step));
    this.left.copy(this.camera.object.position);
    if (wheel.units === 0) this.wheel = null;
    // Behind the surface: look for the next one in the same direction.
    else if (step >= distance) wheel.anchor = this.anchorAt(wheel.at);
  }

  private readonly handleDown = (e: PointerEvent) => {
    this.element.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.begin(gestureType(e));
  };

  private readonly handleMove = (e: PointerEvent) => {
    if (!this.gesture || !this.pointers.has(e.pointerId)) return;
    const type = this.gesture.type === 'pinch' ? 'pinch' : gestureType(e);
    // Go on from here when keys have moved the camera or another button is pressed.
    if (type !== this.gesture.type || this.movedElsewhere()) this.begin(type);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.apply();
    this.options.requestRender();
  };

  private readonly handleUp = (e: PointerEvent) => {
    if (!this.pointers.delete(e.pointerId)) return;
    if (this.pointers.size > 0) this.begin('move');
    else this.gesture = null;
  };

  private readonly handleWheel = (e: WheelEvent) => {
    e.preventDefault();
    const unit = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : e.deltaMode === WheelEvent.DOM_DELTA_PAGE ? 100 : 1;
    // Browsers report a pinch on a touchpad as small wheel movements with Ctrl.
    const units = -e.deltaY * unit * (e.ctrlKey ? 10 : 1);
    const at = { x: e.clientX, y: e.clientY };
    this.camera.interrupt();
    if (this.wheel && this.movedElsewhere()) this.wheel = null;
    this.left.copy(this.camera.object.position);
    if (this.wheel && this.wheel.at.x === at.x && this.wheel.at.y === at.y) this.wheel.units += units;
    else this.wheel = { units: (this.wheel?.units ?? 0) + units, anchor: this.anchorAt(at), at };
    this.options.requestRender();
  };

  private begin(type: Gesture['type']): void {
    this.camera.interrupt();
    this.wheel = null;
    const start = new Map(this.pointers);
    const [a, b] = [...start.values()];
    const middle = b ? middleOf(a, b) : a;
    const { object, yaw, pitch } = this.camera;
    this.gesture = {
      type: b ? 'pinch' : type, anchor: this.anchorAt(middle), eye: object.position.clone(), yaw, pitch, start,
    };
    this.left.copy(object.position);
  }

  private apply(): void {
    const { gesture } = this;
    if (!gesture) return;
    const { type, anchor, eye, yaw, pitch, start } = gesture;
    const [[id, from], second] = [...start];
    const to = this.pointers.get(id)!;
    const turn = TURN / this.element.clientHeight;

    if (type === 'move') {
      this.camera.setPose(this.pulled(anchor, eye, to));
    } else if (type === 'turn') {
      this.camera.orbit(anchor, eye, yaw, pitch, -(to.x - from.x) * turn, -(to.y - from.y) * turn);
    } else {
      const [from2, to2] = [second[1], this.pointers.get(second[0])!];
      const angle = (p: Point, q: Point) => Math.atan2(q.y - p.y, q.x - p.x);
      const length = (p: Point, q: Point) => Math.max(1, Math.hypot(q.x - p.x, q.y - p.y));
      // Fingers that go up or down together tilt; in a pinch they go apart.
      const [dy, dy2] = [to.y - from.y, to2.y - from2.y];
      const tilt = dy * dy2 > 0 ? Math.sign(dy) * Math.min(Math.abs(dy), Math.abs(dy2)) : 0;
      const closer = anchor.clone().lerp(eye, length(from, from2) / length(to, to2));
      this.camera.orbit(anchor, closer, yaw, pitch, angle(to, to2) - angle(from, from2), -tilt * turn);
      // Up and down is for tilting, so the map follows the fingers only sideways.
      const at = { x: middleOf(to, to2).x, y: middleOf(from, from2).y };
      this.camera.setPose(this.pulled(anchor, this.camera.object.position, at));
    }
    this.left.copy(this.camera.object.position);
  }

  private movedElsewhere(): boolean {
    return !this.left.equals(this.camera.object.position);
  }

  /** Where the camera has to move from `eye` for the anchor to appear at a point of the page. */
  private pulled(anchor: ThreeModule.Vector3, eye: ThreeModule.Vector3, to: Point): ThreeModule.Vector3 {
    const { direction } = this.rayAt(to);
    const limit = anchor.distanceTo(eye) * MAX_STRETCH;
    const distance = (anchor.y - eye.y) / direction.y;
    const shown = eye.clone().addScaledVector(direction, distance >= 0 && distance < limit ? distance : limit);
    return new this.THREE.Vector3(eye.x + anchor.x - shown.x, eye.y, eye.z + anchor.z - shown.z);
  }

  private anchorAt(point: Point): ThreeModule.Vector3 {
    const ray = this.rayAt(point);
    return this.surface(ray) ?? ray.at(this.camera.focusDistance, new this.THREE.Vector3());
  }

  private rayAt({ x, y }: Point): ThreeModule.Ray {
    const rect = this.element.getBoundingClientRect();
    const raycaster = new this.THREE.Raycaster();
    raycaster.setFromCamera(
      new this.THREE.Vector2(((x - rect.left) / rect.width) * 2 - 1, 1 - ((y - rect.top) / rect.height) * 2),
      this.camera.object,
    );
    return raycaster.ray;
  }
}
