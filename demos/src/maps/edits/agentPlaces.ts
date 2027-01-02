import { flipZ } from '../location';

/** In the game's coordinates. Fails outside of the map. */
export type GroundAt = (x: number, z: number) => Promise<number>;

/** `getHeight` takes a point in scene space and gives null outside of the map. */
export function createGroundAt(getHeight: (x: number, z: number) => Promise<number | null>): GroundAt {
  return async (x, z) => {
    const [sceneX, , sceneZ] = flipZ([x, 0, z]);
    const height = await getHeight(sceneX, sceneZ);
    if (height === null) throw new Error(`The point x ${x}, z ${z} is outside of the map.`);
    return height;
  };
}

/** Where an agent wants to put something. */
export interface AgentPlace {
  x?: number;
  y?: number;
  z?: number;
  /** In degrees, see `heading`. */
  turn?: number;
}

export function checkNumbers(place: AgentPlace): void {
  for (const key of ['x', 'y', 'z', 'turn'] as const) {
    // The map stores 32-bit numbers.
    if (place[key] !== undefined && !Number.isFinite(Math.fround(place[key]))) throw new Error(`${key} is not a valid number.`);
  }
}

/** The new position; without `y`, as high above the ground as before. */
export async function movePos(
  pos: [number, number, number], { x, y, z }: AgentPlace, groundAt: GroundAt,
): Promise<[number, number, number]> {
  const moved: [number, number, number] = [x ?? pos[0], y ?? pos[1], z ?? pos[2]];
  if (x === undefined && z === undefined) return moved;
  const ground = await groundAt(moved[0], moved[2]);
  if (y === undefined) moved[1] += ground - await groundAt(pos[0], pos[2]);
  return moved;
}
