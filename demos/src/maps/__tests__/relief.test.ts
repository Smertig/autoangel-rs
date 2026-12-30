import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Backdrop } from '../backdrop';
import { heightRange, reliefNormals } from '../relief';
import type { MapOverview } from '../worker-protocol';

/** Two squares of two cells side by side, each cell 10 meters wide. */
function emptyMap(): MapOverview {
  return {
    width: 40, length: 20, blockSize: 20, blockRows: 1, blockCols: 2, groundBlocks: 1, reliefBlocks: 1,
    rows: 3, cols: 5, heights: new Float32Array(15).fill(NaN), buildings: [], trees: [], effects: [], models: [], grass: [],
    zones: [], water: [],
  };
}

const WEST = new Float32Array([0, 10, 20, 0, 10, 20, 0, 10, 20]);
const EAST = new Float32Array([20, 20, 20, 20, 20, 20, 20, 20, 20]);

describe('Backdrop', () => {
  it('puts squares side by side without a seam, whichever is loaded first', () => {
    const map = emptyMap();
    const scene = new THREE.Scene();
    const backdrop = new Backdrop(THREE, map, new THREE.Material(), scene);
    backdrop.show(0, 1, EAST);
    backdrop.show(0, 0, WEST);

    expect([...map.heights.slice(5, 10)]).toEqual([0, 10, 20, 20, 20]);
    const [east, west] = scene.children.map((mesh) => (mesh as THREE.Mesh).geometry);
    const at = (geometry: THREE.BufferGeometry, name: string, i: number) =>
      new THREE.Vector3().fromBufferAttribute(geometry.getAttribute(name), i).toArray();
    expect(at(west, 'position', 5)).toEqual([0, 20, 0]);
    expect(at(east, 'position', 3)).toEqual([0, 20, 0]);
    expect(at(west, 'normal', 5)).toEqual(at(east, 'normal', 3));
    expect(at(east, 'normal', 3)[0]).toBeCloseTo(-0.5 / Math.hypot(0.5, 1));
  });
});

describe('relief that is partly loaded', () => {
  it('has slopes and a range of heights of the loaded part only', () => {
    const map = emptyMap();
    new Backdrop(THREE, map, new THREE.Material(), new THREE.Scene()).show(0, 0, WEST);
    const normals = reliefNormals(map, 0, 0);
    for (let i = 0; i < normals.length; i += 3) expect(normals[i]).toBeCloseTo(-Math.SQRT1_2);
    expect(heightRange(map.heights)).toEqual([0, 60]);
  });
});
