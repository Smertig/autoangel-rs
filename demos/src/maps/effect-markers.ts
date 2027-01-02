import type * as ThreeModule from 'three';
import { drawMarker, type MarkerStyle } from './marker-image';
import { distanceTo } from './near-files';
import type { Vec3 } from './worker-protocol';

/** Effects farther from the camera have no markers, in meters: maps have hundreds of them. */
const REACH = 80;
/** Diameter on the page, in pixels. */
const SIZE = 28;
/** Markers show through what is at most this much before the effect, in meters, such as the logs around a fire. */
const DEPTH = 1.5;
const STYLES = ['normal', 'selected', 'hovered'] as const;

export interface MarkedEffect {
  id: number;
  /** In scene space. */
  pos: Vec3;
}

/** Round signs at effects near the camera: an effect has no surface to click, and may not be visible now. */
export class EffectMarkers {
  private readonly scene: ThreeModule.Scene;
  private readonly points: Record<MarkerStyle, ThreeModule.Points<ThreeModule.BufferGeometry, ThreeModule.PointsMaterial>>;
  hovered: number | null = null;

  constructor(
    private readonly THREE: typeof ThreeModule,
    public effects: readonly MarkedEffect[],
  ) {
    this.scene = new THREE.Scene();
    const create = (style: MarkerStyle) => {
      const map = new THREE.CanvasTexture(drawMarker(style));
      map.colorSpace = THREE.SRGBColorSpace;
      const material = new THREE.PointsMaterial({
        map, size: SIZE, sizeAttenuation: false, transparent: true, depthWrite: false, toneMapped: false,
      });
      const points = new THREE.Points(new THREE.BufferGeometry(), material);
      points.frustumCulled = false;
      this.scene.add(points);
      return points;
    };
    this.points = { normal: create('normal'), selected: create('selected'), hovered: create('hovered') };
  }

  /** Draw over the finished frame, whose depth is still there. The selected effect has a marker at any distance. */
  render(renderer: ThreeModule.WebGLRenderer, camera: ThreeModule.Camera, selected: number | null): void {
    const { THREE, points } = this;
    const positions: Record<MarkerStyle, number[]> = { normal: [], hovered: [], selected: [] };
    for (const { id, at, distance } of this.near(camera, selected).reverse()) {
      const style = id === selected ? 'selected' : id === this.hovered ? 'hovered' : 'normal';
      // Closer on the same ray, so that it stays in its place on the screen.
      at.lerp(camera.position, Math.min(0.5, DEPTH / distance));
      positions[style].push(...at.toArray());
    }
    for (const style of STYLES) {
      const { geometry } = points[style];
      points[style].visible = positions[style].length > 0;
      // Buffers cannot grow.
      geometry.dispose();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions[style], 3));
    }
    const { autoClear } = renderer;
    renderer.autoClear = false;
    renderer.render(this.scene, camera);
    renderer.autoClear = autoClear;
  }

  /**
   * The effect whose marker is at a point of the page. `surfaceDistance` is how far from the camera the map is there.
   */
  pick(
    camera: ThreeModule.Camera,
    clientX: number,
    clientY: number,
    toPage: (pos: Vec3) => { x: number; y: number } | null,
    surfaceDistance: () => number,
    selected: number | null,
  ): number | null {
    const under = this.near(camera, selected).filter(({ at }) => {
      const page = toPage(at.toArray());
      return page !== null && Math.hypot(page.x - clientX, page.y - clientY) <= SIZE / 2;
    });
    if (under.length === 0) return null;
    const limit = surfaceDistance() + DEPTH;
    const visible = under.filter(({ distance }) => distance < limit);
    return (visible.find(({ id }) => id === selected) ?? visible[0])?.id ?? null;
  }

  dispose(): void {
    for (const { geometry, material } of Object.values(this.points)) {
      geometry.dispose();
      material.map!.dispose();
      material.dispose();
    }
  }

  /** Those that have markers, from the nearest one. */
  private near({ position }: ThreeModule.Camera, selected: number | null) {
    return this.effects
      .filter((effect) => effect.id === selected || distanceTo(effect, position) < REACH)
      .map((effect) => ({
        id: effect.id, at: new this.THREE.Vector3(...effect.pos), distance: distanceTo(effect, position),
      }))
      .sort((a, b) => a.distance - b.distance);
  }
}
