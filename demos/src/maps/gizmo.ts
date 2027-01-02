import type * as ThreeModule from 'three';
import type { TransformControls } from 'three/addons/controls/TransformControls.js';
import type { Vec3 } from './worker-protocol';

/** Relative to what three draws by default. */
const ARROWS_SIZE = 1.3;
/** The ring goes around the arrows. */
const RING_SIZE = 1.9;

/** Calmer than the pure colors of three, which are hard to look at and to tell from a bright map. */
const COLORS = new Map([[0xff0000, 0xee5a48], [0x00ff00, 0x6ccb45], [0x0000ff, 0x5b9cf0], [0xffff00, 0xffd84a]]);
const RIM_COLOR = 0x14181c;
/** Relative to the length of an arrow before it is scaled. */
const RIM_WIDTH = 0.012;
/** Layer of the handles that have a rim: all but the translucent ones. */
const RIM_LAYER = 1;

/** What dragging a handle has done since it was grabbed. */
export interface GizmoChange {
  /** In scene space. */
  offset: Vec3;
  /** Clockwise, seen from above. */
  degrees: number;
}

export interface GizmoDrag {
  type: 'move' | 'raise' | 'turn';
  /** With the pointer at a point of the page. */
  move(clientX: number, clientY: number): GizmoChange;
  end(): void;
}

/** Handles of three on the selected object: arrows and planes that move it, and a ring that turns it. */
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
    ring.showX = ring.showZ = false;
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
    for (const controls of [arrows, ring]) controls.pointerHover(this.pointer(at.clientX, at.clientY, 0));
    // The far half of the ring is not drawn, and the near one is before the arrows.
    if (ring.axis) (this.isNear(at.clientX, at.clientY) ? arrows : ring).axis = null;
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
    if (controls === this.ring) {
      // The controls turn by the way along the screen, and not by the angle around the middle.
      const start = this.headingAt(clientX, clientY) ?? 0;
      let degrees = 0;
      return {
        type: 'turn',
        move: (x, y) => {
          // Above the horizon it stays as it was.
          degrees = Math.round((this.headingAt(x, y) ?? start + degrees) - start);
          return { offset: [0, 0, 0], degrees };
        },
        end,
      };
    }
    return {
      type: controls.axis === 'Y' ? 'raise' : 'move',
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

  /** From the middle to what a point of the page shows on the level of the ring; null above the horizon. */
  private levelAt(clientX: number, clientY: number): ThreeModule.Vector3 | null {
    const { THREE, camera, pivot: { position } } = this;
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2().copy(this.pointer(clientX, clientY, 0)), camera);
    const level = new THREE.Plane(new THREE.Vector3(0, 1, 0), -position.y);
    return raycaster.ray.intersectPlane(level, new THREE.Vector3())?.sub(position) ?? null;
  }

  private headingAt(clientX: number, clientY: number): number | null {
    const at = this.levelAt(clientX, clientY);
    return at && this.THREE.MathUtils.radToDeg(Math.atan2(at.x, -at.z));
  }

  /** Whether it is on the camera's side of the middle. */
  private isNear(clientX: number, clientY: number): boolean {
    const toCamera = this.camera.position.clone().sub(this.pivot.position).setY(0);
    return (this.levelAt(clientX, clientY)?.dot(toCamera) ?? 0) > 0;
  }

  /** As the controls make it from an event, which their types ask for instead. */
  private pointer(clientX: number, clientY: number, button: number): PointerEvent {
    const { left, top, width, height } = this.element.getBoundingClientRect();
    const [x, y] = [((clientX - left) / width) * 2 - 1, 1 - ((clientY - top) / height) * 2];
    return { x, y, button } as PointerEvent;
  }
}
