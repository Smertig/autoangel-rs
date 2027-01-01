import { describe, expect, it } from 'vitest';
import { placeAt, SurfaceDrag } from '../placing';

/** A plain seen from above, 1 meter in a pixel, with a roof at 20 m where x is over 100. In low
 * detail the ground looks 0.5 m higher. It ends at x = 200. */
const surface = (x: number, z: number) => ({ point: [x, x > 100 ? 20 : 0.5, z] as [number, number, number], isGround: x <= 100 });
const world = {
  surfaceAt: (x: number, z: number) => (z < 0 ? null : surface(x, z)),
  floorUnder: ([x, , z]: [number, number, number]) => surface(x, z),
  groundHeight: async (x: number) => (x > 200 ? null : 0),
  toPage: ([x, , z]: [number, number, number]) => ({ x, y: z }),
};

describe('placeAt', () => {
  it('stands on the exact ground, on roofs and not outside of the map', async () => {
    expect(await placeAt(world, 10, 30)).toEqual([10, 0, 30]);
    expect(await placeAt(world, 150, 30)).toEqual([150, 20, 30]);
    expect(await placeAt(world, 250, 30)).toBeNull();
  });
});

describe('SurfaceDrag', () => {
  it('keeps the grabbed point under the pointer and the height above the ground', async () => {
    const drag = new SurfaceDrag(world, [10, 7, 30], 12, 25);
    expect(drag.move(52, 25)).toEqual([50, 7, 30]);
    expect(await drag.drop()).toEqual([50, 7, 30]);
  });

  it('goes up to a roof and down from it', async () => {
    const up = new SurfaceDrag(world, [10, 0, 30], 10, 30);
    up.move(150, 30);
    expect(await up.drop()).toEqual([150, 20, 30]);
    const down = new SurfaceDrag(world, [150, 20, 30], 150, 30);
    down.move(10, 30);
    expect(await down.drop()).toEqual([10, 0, 30]);
  });

  it('leaves the model when it is not moved or goes outside', async () => {
    const drag = new SurfaceDrag(world, [10, 0, 30], 10, 30);
    expect(await drag.drop()).toBeNull();
    drag.move(250, 30);
    expect(await drag.drop()).toBeNull();
    drag.move(50, 30);
    expect(drag.move(50, -10)).toBeNull();
    expect(await drag.drop()).toBeNull();
  });
});
