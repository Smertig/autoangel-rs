import * as THREE from 'three';
import { expect, it } from 'vitest';
import { rotateAround } from '../edits/types';
import { Gizmo } from '../gizmo';
import { flipZ } from '../location';
import type { Vec3 } from '../worker-protocol';

/** The gizmo stands at 100, 10, 50; the camera looks at it from the south and above. */
async function setup(eyeX = 100) {
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1000);
  camera.position.set(eyeX, 30, 80);
  camera.lookAt(100, 10, 50);
  camera.updateMatrixWorld();
  const element = { getBoundingClientRect: () => ({ left: 20, top: 10, width: 800, height: 800 }) };
  const gizmo = await Gizmo.create(THREE, camera, element as HTMLElement, () => {});
  gizmo.place(new THREE.Vector3(100, 10, 50));
  /** Where a point relative to the gizmo is on the page. */
  const page = (...offset: Vec3) => {
    const { x, y } = new THREE.Vector3(100, 10, 50).add(new THREE.Vector3(...offset)).project(camera);
    return [20 + (x + 1) * 400, 10 + (1 - y) * 400] as const;
  };
  const grab = (...offset: Vec3) => {
    gizmo.place(new THREE.Vector3(100, 10, 50));
    const drag = gizmo.grab(...page(...offset));
    if (!drag || drag === 'middle') throw new Error(`Grabbed ${drag}`);
    return drag;
  };
  return { gizmo, page, grab };
}

/** Of the ring, in meters at this distance. */
const RADIUS = 7.6;

it('moves along the arrow that is grabbed, and nowhere else', async () => {
  // From aside, so that no arrow is behind another.
  const { page, grab } = await setup(120);
  for (const [from, to, type] of [
    [[5, 0, 0], [9, 0, 0], 'move'],
    [[0, 5, 0], [0, 8, 0], 'raise'],
    [[0, 0, 5], [0, 0, 9], 'move'],
  ] as Array<[Vec3, Vec3, string]>) {
    const drag = grab(...from);
    expect(drag.type).toBe(type);
    const { offset, degrees } = drag.move(...page(...to));
    offset.forEach((v, i) => expect(v).toBeCloseTo(to[i] - from[i], 1));
    expect(degrees).toBeCloseTo(0);
    drag.end();
  }
});

it('turns by the near side of the ring, also where an arrow is behind it', async () => {
  const { page, grab } = await setup();
  // Aside of the place where two rings meet.
  const drag = grab(RADIUS * Math.sin(0.3), 0, RADIUS * Math.cos(0.3));
  expect(drag.type).toBe('turn');
  // The near side is the south one, so this is counterclockwise from above.
  expect(drag.move(...page(RADIUS, 0, RADIUS))).toEqual({ offset: [0, 0, 0], degrees: -28 });
  expect(drag.move(...page(RADIUS, 0, 0)).degrees).toBe(-73);
  drag.end();
  expect(grab(0, 5, 0).type).toBe('raise');
});

it('turns around every axis, and the object follows the pointer', async () => {
  // From aside, and along an axis, where one of the rings is seen from its edge.
  for (const eyeX of [120, 100]) {
    const { page, grab } = await setup(eyeX);
    for (const [from, axis] of [[eyeX === 100 ? [0, -3.1, 6.9] : [0, 5.4, 5.4], 'x'], [[5.4, 0, 5.4], 'y'], [[6.6, 3.8, 0], 'z']] as Array<[Vec3, 'x' | 'y' | 'z']>) {
      if (axis === 'z' && eyeX === 100) continue;
      const to = new THREE.Vector3(...from)
        .applyAxisAngle(new THREE.Vector3(Number(axis === 'x'), Number(axis === 'y'), Number(axis === 'z')), 0.2).toArray();
      const drag = grab(...from);
      expect(drag).toMatchObject({ type: 'turn', axis });
      const { degrees } = drag.move(...page(...to));
      drag.end();
      const item = { pos: flipZ(from), dir: [0, 0, 1] as Vec3, up: [0, 1, 0] as Vec3 };
      flipZ(rotateAround(item, axis, degrees, [0, 0, 0]).pos).forEach((v, i) => expect(Math.abs(v - to[i])).toBeLessThan(
        // Seen from its edge, the ring turns by the way along the line.
        axis === 'x' && eyeX === 100 ? 1 : 0.3,
      ));
    }
  }
});

it('goes on with a drag when another finger is lifted', async () => {
  const { gizmo, page, grab } = await setup();
  const drag = grab(5, 0, 0);
  gizmo.hover(null);
  expect(drag.move(...page(9, 0, 0)).offset[0]).toBeCloseTo(4, 1);
  drag.end();
  expect(grab(5, 0, 0).type).toBe('move');
});

it('leaves the middle and the map around to others', async () => {
  const { gizmo, page } = await setup();
  expect(gizmo.grab(...page(0, 0, 0))).toBe('middle');
  expect(gizmo.grab(...page(20, 0, 0))).toBeNull();
  // The far half of the ring is not drawn.
  expect(gizmo.grab(...page(-5, 0, -5.7))).toBeNull();
  expect(gizmo.hover(null)).toBe(false);
});
