import * as THREE from 'three';
import { expect, it } from 'vitest';
import { createGrid, gridHeight } from '../backdrop';

it('measures the height of the drawn surface', () => {
  const heights = new Float32Array([0, 3, 1, 5, 2, 8, 4, 4, 7, 1, 6, 9]);
  const mesh = new THREE.Mesh(
    createGrid(THREE, 3, 4, 1, 0, 0, heights, new Float32Array(36)),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
  );
  const down = new THREE.Vector3(0, -1, 0);
  for (const [x, z] of [[0.2, 0.3], [0.8, 0.9], [2.6, 1.2], [1.5, 1.75]]) {
    const [hit] = new THREE.Raycaster(new THREE.Vector3(x, 100, z), down).intersectObject(mesh);
    expect(gridHeight(heights, 4, x, z)).toBeCloseTo(hit.point.y, 4);
  }
  // The edges belong to the last cells.
  expect(gridHeight(heights, 4, 3, 2)).toBe(9);
  expect(gridHeight(heights, 4, 0, 0)).toBe(0);
});
