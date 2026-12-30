import type * as ThreeModule from 'three';
import { placeRelief, reliefCells, reliefNormals } from './relief';
import type { MapOverview } from './worker-protocol';

export function createGrid(
  THREE: typeof ThreeModule,
  rows: number, cols: number, cell: number, left: number, top: number, heights: Float32Array, normals: Float32Array,
): ThreeModule.BufferGeometry {
  const positions = new Float32Array(rows * cols * 3);
  for (let r = 0, i = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++, i++) {
      positions.set([left + c * cell, heights[i], top + r * cell], i * 3);
    }
  }
  const indices = new Uint32Array((rows - 1) * (cols - 1) * 6);
  for (let r = 0, i = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++, i += 6) {
      const a = r * cols + c;
      indices.set([a, a + cols, a + 1, a + 1, a + cols, a + cols + 1], i);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  return geometry;
}

/** The whole map in low detail behind the detailed blocks; appears square by square. */
export class Backdrop {
  /** Loaded squares by `row:col`. */
  private readonly squares = new Map<string, ThreeModule.Mesh>();

  constructor(
    private readonly THREE: typeof ThreeModule,
    private readonly map: MapOverview,
    private readonly material: ThreeModule.Material,
    private readonly scene: ThreeModule.Scene,
  ) {}

  /** Add a loaded square to the scene and to the heights of the map. */
  show(row: number, col: number, heights: Float32Array): void {
    const { THREE, map } = this;
    placeRelief(map, row, col, heights);
    const cell = map.width / (map.cols - 1);
    const cells = reliefCells(map);
    const mesh = new THREE.Mesh(createGrid(
      THREE, cells + 1, cells + 1, cell,
      -map.width / 2 + col * cells * cell, -map.length / 2 + row * cells * cell,
      heights, reliefNormals(map, row, col),
    ), this.material);
    mesh.renderOrder = -2;
    this.scene.add(mesh);
    this.squares.set(`${row}:${col}`, mesh);

    // The slopes at the edges of the squares around are known now.
    for (let r = row - 1; r <= row + 1; r++) {
      for (let c = col - 1; c <= col + 1; c++) {
        const other = this.squares.get(`${r}:${c}`);
        if (!other || other === mesh) continue;
        const normals = other.geometry.getAttribute('normal') as ThreeModule.BufferAttribute;
        normals.copyArray(reliefNormals(map, r, c));
        normals.needsUpdate = true;
      }
    }
  }
}
