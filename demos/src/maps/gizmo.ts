import type * as ThreeModule from 'three';
import type { TransformControls } from 'three/addons/controls/TransformControls.js';
import type { Vec3 } from './worker-protocol';

/** Relative to what three draws by default. */
const ARROWS_SIZE = 1.3;
/** The rings go around the arrows. */
const RING_SIZE = 1.9;

/** Calmer than the pure colors of three, which are hard to look at and to tell from a bright map. */
const COLORS = new Map([[0xff0000, 0xee5a48], [0x00ff00, 0x6ccb45], [0x0000ff, 0x5b9cf0], [0xffff00, 0xffd84a]]);
const RIM_COLOR = 0x14181c;
/** Relative to the length of an arrow before it is scaled. */
const RIM_WIDTH = 0.012;
/** Layer of the handles that have a rim: all but the translucent ones. */
const RIM_LAYER = 1;

const RING_AXES = ['X', 'Y', 'Z'] as const;
type RingAxis = typeof RING_AXES[number];
/** Points of a ring to find the nearest one to a pointer. */
const RING_POINTS = 96;
/** How far from a ring, in its radii, a pointer takes it: with an arrow there too, and without. */
const ON_RING = 0.07;
const NEAR_RING = 0.15;
/** Sine of the angle between a ring and the view under which the ring is taken for a line. */
const MIN_RING_TILT = 0.3;
/** The same, when it covers what is inside of it. */
const LINE_TILT = 0.1;

/** What dragging a handle has done since it was grabbed. */
export interface GizmoChange {
  /** In scene space. */
  offset: Vec3;
  /** Around an axis of the game, as `rotateAround` takes them. */
  degrees: number;
}

export type GizmoDrag = ({ type: 'move' | 'raise' } | { type: 'turn'; axis: Lowercase<RingAxis> }) & {
  /** With the pointer at a point of the page. */
  move(clientX: number, clientY: number): GizmoChange;
  end(): void;
};

/** Handles of three on the selected object: arrows and planes that move it, and rings that turn it. */
export class Gizmo {
  private readonly scene: ThreeModule.Scene;
  /** What the handles change; the object itself is moved by the edits. */
  private readonly pivot: ThreeModule.Object3D;
  /** Draws the handles a little thicker, under them. */
  private readonly rim: ThreeModule.MeshBasicMaterial;
  private readonly arrows: TransformControls;
  private readonly ring: TransformControls;

  static async create(
    THREE: typeof ThreeModule, camera: ThreeModule.PerspectiveCamera, element: HTMLElement, onChange: () => void,
  ): Promise<Gizmo> {
    const { TransformControls } = await import('three/addons/controls/TransformControls.js');
    // Without the element they don't listen to it: the camera and the edits share its pointers.
    return new Gizmo(THREE, camera, element, new TransformControls(camera), new TransformControls(camera), onChange);
  }

  private constructor(
    private readonly THREE: typeof ThreeModule,
    private readonly camera: ThreeModule.PerspectiveCamera,
    private readonly element: HTMLElement,
    arrows: TransformControls,
    ring: TransformControls,
    onChange: () => void,
  ) {
    this.pivot = new THREE.Object3D();
    this.arrows = arrows;
    this.ring = ring;
    ring.setMode('rotate');
    // Without the outer ring and the ball, which turn by the screen and not around an axis.
    const helper = ring.getHelper();
    for (const name of ['E', 'XYZE']) {
      for (let part; (part = helper.getObjectByName(name));) part.removeFromParent();
    }
    this.scene = new THREE.Scene();
    this.scene.add(this.pivot);
    this.rim = this.createRim();
    for (const controls of [arrows, ring]) {
      this.paint(controls.getHelper());
      this.scene.add(controls.attach(this.pivot).getHelper());
      controls.addEventListener('change', onChange);
    }
  }

  /** Put the handles at a point of the scene, unless one of them is being dragged. */
  place(at: ThreeModule.Vector3): void {
    if (this.arrows.dragging || this.ring.dragging) return;
    this.pivot.position.copy(at);
    // They are as large as the height of the view allows, but a phone is narrow.
    const size = Math.min(1, this.camera.aspect);
    this.arrows.setSize(ARROWS_SIZE * size);
    this.ring.setSize(RING_SIZE * size);
  }

  /** Draw over the finished frame. */
  render(renderer: ThreeModule.WebGLRenderer): void {
    const { autoClear } = renderer;
    renderer.autoClear = false;
    const layers = this.camera.layers.mask;
    this.camera.layers.set(RIM_LAYER);
    this.scene.overrideMaterial = this.rim;
    renderer.render(this.scene, this.camera);
    this.camera.layers.mask = layers;
    this.scene.overrideMaterial = null;
    renderer.render(this.scene, this.camera);
    renderer.autoClear = autoClear;
  }

  /** Highlight the handle under a point of the page. Returns whether there is one. */
  hover(at: { clientX: number; clientY: number } | null): boolean {
    const { arrows, ring } = this;
    // Another finger may be lifted during a drag.
    if (arrows.dragging || ring.dragging) return true;
    if (!at) {
      arrows.axis = ring.axis = null;
      return false;
    }
    this.scene.updateMatrixWorld();
    arrows.pointerHover(this.pointer(at.clientX, at.clientY, 0));
    // From its edge, a ring is a line over the arrows and the middle.
    const rings = arrows.axis ? RING_AXES.filter((axis) => this.tilt(axis) > LINE_TILT) : RING_AXES;
    const { axis, distance } = this.nearestRing(rings, this.rayAt(at.clientX, at.clientY));
    ring.axis = distance < (arrows.axis ? ON_RING : NEAR_RING) ? axis : null;
    if (ring.axis) arrows.axis = null;
    return this.hovered !== null;
  }

  /**
   * Start dragging the handle under a point of the page. The middle is not for this class to
   * drag: it moves the object over the surface, as the object itself does.
   */
  grab(clientX: number, clientY: number): GizmoDrag | 'middle' | null {
    this.hover({ clientX, clientY });
    const controls = this.hovered;
    if (!controls) return null;
    if (controls.axis === 'XYZ') return 'middle';
    // Turns the plane that the pointer is projected on to the handle.
    this.scene.updateMatrixWorld();
    const { pivot } = this;
    const from = pivot.position.clone();
    controls.pointerDown(this.pointer(clientX, clientY, 0));
    const end = () => controls.pointerUp(this.pointer(0, 0, 0));
    const { axis } = controls;
    if (controls === this.ring) {
      const measure = this.measureTurn(axis as RingAxis, clientX, clientY);
      // The scene is a mirror image of the game along Z, so that the other axes turn the other way.
      const sign = axis === 'Z' ? 1 : -1;
      return {
        type: 'turn',
        axis: axis!.toLowerCase() as Lowercase<RingAxis>,
        move: (x, y) => ({ offset: [0, 0, 0], degrees: sign * Math.round(measure(x, y)) }),
        end,
      };
    }
    return {
      type: axis === 'Y' ? 'raise' : 'move',
      move: (x, y) => {
        controls.pointerMove(this.pointer(x, y, -1));
        return { offset: pivot.position.clone().sub(from).toArray(), degrees: 0 };
      },
      end,
    };
  }

  dispose(): void {
    for (const controls of [this.arrows, this.ring]) controls.getHelper().dispose();
    this.rim.dispose();
  }

  /** The published page has a version of three without `setColors`. */
  private paint(helper: ThreeModule.Object3D): void {
    const painted = new Set<ThreeModule.Material>();
    helper.traverse((object) => {
      const { isMesh, material, layers } = object as ThreeModule.Mesh<ThreeModule.BufferGeometry, ThreeModule.MeshBasicMaterial>;
      if (!isMesh) return;
      if (material.opacity === 1) layers.enable(RIM_LAYER);
      // Handles share materials.
      const color = COLORS.get(material.color.getHex());
      if (color !== undefined && !painted.has(material)) material.color.setHex(color);
      painted.add(material);
    });
  }

  private createRim(): ThreeModule.MeshBasicMaterial {
    const rim = new this.THREE.MeshBasicMaterial({ color: RIM_COLOR, depthTest: false, depthWrite: false });
    rim.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>', `#include <begin_vertex>\ntransformed += normal * ${RIM_WIDTH};`,
      );
    };
    return rim;
  }

  private get hovered(): TransformControls | null {
    return [this.arrows, this.ring].find(({ axis }) => axis !== null) ?? null;
  }

  private rayAt(clientX: number, clientY: number): ThreeModule.Ray {
    const raycaster = new this.THREE.Raycaster();
    raycaster.setFromCamera(new this.THREE.Vector2().copy(this.pointer(clientX, clientY, 0)), this.camera);
    return raycaster.ray;
  }

  private toCamera(): ThreeModule.Vector3 {
    return this.camera.position.clone().sub(this.pivot.position);
  }

  /** Of the rings in the scene: three keeps the size of its handles on the screen so. */
  private ringRadius(): number {
    const view = 1.9 * Math.tan((this.camera.fov * Math.PI) / 360);
    return (0.5 * this.toCamera().length() * view * this.ring.size) / 4;
  }

  /**
   * Which of `axes` has the ring whose near half a ray passes closest to, and how close, in its radii. The controls
   * also find the far halves, which are not drawn.
   */
  private nearestRing(axes: readonly RingAxis[], ray: ThreeModule.Ray): { axis: RingAxis; distance: number } {
    const { THREE, pivot: { position } } = this;
    const radius = this.ringRadius();
    const toCamera = this.toCamera();
    return axes.map((axis) => {
      const [side, other] = RING_AXES.filter((name) => name !== axis).map((name) => this.direction(name));
      let distance = Infinity;
      for (let i = 0; i < RING_POINTS; i++) {
        const angle = (i / RING_POINTS) * 2 * Math.PI;
        const point = new THREE.Vector3().addScaledVector(side, Math.cos(angle)).addScaledVector(other, Math.sin(angle));
        if (point.dot(toCamera) < 0) continue;
        distance = Math.min(distance, ray.distanceToPoint(point.multiplyScalar(radius).add(position)) / radius);
      }
      return { axis, distance };
    }).reduce((a, b) => (b.distance < a.distance ? b : a));
  }

  /** Sine of the angle between a ring and the view. */
  private tilt(axis: RingAxis): number {
    return Math.abs(this.direction(axis).dot(this.toCamera().normalize()));
  }

  private direction(axis: RingAxis): ThreeModule.Vector3 {
    return new this.THREE.Vector3(Number(axis === 'X'), Number(axis === 'Y'), Number(axis === 'Z'));
  }

  /**
   * The angle, in degrees around an axis of the scene, by which a pointer turns from where it is
   * now. The controls themselves turn by the way along the screen, which is too fast and does
   * nothing at the ends of a ring.
   */
  private measureTurn(axis: RingAxis, clientX: number, clientY: number): (clientX: number, clientY: number) => number {
    const { THREE, pivot: { position } } = this;
    const normal = this.direction(axis);
    const toCamera = this.toCamera().normalize();
    const radToDeg = THREE.MathUtils.radToDeg;
    const hit = (plane: ThreeModule.Vector3, x: number, y: number) =>
      this.rayAt(x, y).intersectPlane(
        new THREE.Plane().setFromNormalAndCoplanarPoint(plane, position), new THREE.Vector3(),
      )?.sub(position) ?? null;

    if (this.tilt(axis) < MIN_RING_TILT) {
      // Almost from its edge the ring is a line: the near side goes along it with the pointer.
      const along = normal.clone().cross(toCamera).normalize().divideScalar(this.ringRadius());
      const start = hit(toCamera, clientX, clientY);
      return (x, y) => {
        const at = hit(toCamera, x, y);
        return start && at ? radToDeg(at.sub(start).dot(along)) : 0;
      };
    }
    let last = hit(normal, clientX, clientY);
    let degrees = 0;
    return (x, y) => {
      const at = hit(normal, x, y);
      // Behind the horizon it stays as it was.
      if (last && at) {
        degrees += radToDeg(Math.atan2(last.clone().cross(at).dot(normal), last.dot(at)));
        last = at;
      }
      return degrees;
    };
  }

  /** As the controls make it from an event, which their types ask for instead. */
  private pointer(clientX: number, clientY: number, button: number): PointerEvent {
    const { left, top, width, height } = this.element.getBoundingClientRect();
    const [x, y] = [((clientX - left) / width) * 2 - 1, 1 - ((clientY - top) / height) * 2];
    return { x, y, button } as PointerEvent;
  }
}
