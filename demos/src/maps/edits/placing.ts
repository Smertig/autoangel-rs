import type { MapWorld, Surface } from '../map-world';
import type { Vec3 } from '../worker-protocol';

type Surfaces = Pick<MapWorld, 'surfaceAt' | 'floorUnder' | 'groundHeight' | 'toPage'>;

/** For what is not put on buildings. */
export function onGround(world: Pick<MapWorld, 'groundAtPage' | 'groundUnder' | 'groundHeight' | 'toPage'>): Surfaces {
  return {
    surfaceAt: (clientX, clientY) => world.groundAtPage(clientX, clientY),
    floorUnder: (point) => world.groundUnder(point),
    groundHeight: (x, z) => world.groundHeight(x, z),
    toPage: (point) => world.toPage(point),
  };
}

/** The exact place for a surface found in low detail; null outside of the map. In scene space. */
async function exactPoint(world: Surfaces, { point: [x, y, z], isGround }: Surface): Promise<Vec3 | null> {
  const height = await world.groundHeight(x, z);
  return height === null ? null : [x, isGround ? height : y, z];
}

/** Where to put a model by a click: on a building or on the ground. */
export async function placeAt(world: Surfaces, clientX: number, clientY: number): Promise<Vec3 | null> {
  const surface = world.surfaceAt(clientX, clientY);
  return surface && exactPoint(world, surface);
}

/**
 * Drags what is at `pos` by any point of it. It keeps its height above what it stands on, as
 * many models of maps fly.
 */
export class SurfaceDrag {
  private readonly from: Surface;
  /** From the grabbed point to the floor, on the page. */
  private readonly offset: { x: number; y: number };
  private to: Surface | null = null;

  constructor(private readonly world: Surfaces, private readonly pos: Vec3, clientX: number, clientY: number) {
    this.from = world.floorUnder(pos);
    const foot = world.toPage(this.from.point);
    this.offset = foot ? { x: foot.x - clientX, y: foot.y - clientY } : { x: 0, y: 0 };
  }

  /** Where it is to be shown; null when there is nothing under the pointer. */
  move(clientX: number, clientY: number): Vec3 | null {
    const to = this.world.surfaceAt(clientX + this.offset.x, clientY + this.offset.y);
    this.to = to;
    return to && this.raise(to.point, this.from.point);
  }

  /** Where it is left; null when it was not moved or there is no map under the pointer. */
  async drop(): Promise<Vec3 | null> {
    if (!this.to) return null;
    const [from, to] = await Promise.all([this.from, this.to].map((surface) => exactPoint(this.world, surface)));
    return from && to && this.raise(to, from);
  }

  private raise([x, y, z]: Vec3, from: Vec3): Vec3 {
    return [x, y + this.pos[1] - from[1], z];
  }
}
