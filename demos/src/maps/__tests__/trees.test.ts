import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { BuildingMaterials } from '../building-materials';
import { Trees } from '../trees';
import type { TreeData, TreeKind } from '../worker-protocol';

const mesh = () => ({
  positions: new Float32Array(9), normals: new Float32Array(9), uvs: new Float32Array(6),
  indices: new Uint16Array([0, 1, 2]),
});
const data: TreeData = {
  barkTexture: 'Oak_Bark.tga', bark: mesh(), crown: { ...mesh(), corners: new Float32Array(6) },
};
const kind: TreeKind = {
  model: 'trees/oak/oak.spt', texture: 'trees/oak/leaves.dds', positions: [[0, 1, 0], [50, 2, 0], [500, 3, 0]],
};
const settle = () => new Promise((resolve) => setTimeout(resolve));

function setup(load: (kind: TreeKind) => Promise<TreeData>) {
  const used: string[] = [];
  const materials = {
    acquire: (path: string) => { used.push(path); return new THREE.MeshBasicMaterial(); },
    release: (path: string) => { used.splice(used.indexOf(path), 1); },
  } as unknown as BuildingMaterials;
  const scene = new THREE.Scene();
  const trees = new Trees(THREE, {
    kinds: [kind], radius: 100, scene, load, bark: materials, crowns: materials, onChange: () => {},
  });
  const heights = () => scene.children.map((child) => {
    const instanced = child as THREE.InstancedMesh;
    return Array.from({ length: instanced.count }, (_, i) => {
      const matrix = new THREE.Matrix4();
      instanced.getMatrixAt(i, matrix);
      return matrix.elements[13];
    });
  });
  return { trees, used, heights };
}

describe('Trees', () => {
  it('shows only trees around the center, loading each kind once', async () => {
    const load = vi.fn(async () => data);
    const { trees, used, heights } = setup(load);
    trees.moveTo(0, 0);
    expect(trees.pending).toBe(1);
    await settle();
    expect(trees.pending).toBe(0);
    expect(heights()).toEqual([[1, 2], [1, 2]]);
    expect(used).toEqual(['trees/oak/oak_bark.dds', 'trees/oak/leaves.dds']);

    trees.moveTo(480, 0);
    expect(heights()).toEqual([[3], [3]]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('frees a kind that left the view, also before it has loaded', async () => {
    const { trees, used, heights } = setup(async () => data);
    trees.moveTo(0, 0);
    await settle();
    trees.moveTo(9999, 0);
    expect(heights()).toEqual([]);
    expect(used).toEqual([]);

    trees.moveTo(0, 0);
    trees.moveTo(9999, 0);
    await settle();
    expect(heights()).toEqual([]);
    expect(used).toEqual([]);
  });

  it('does not request a broken kind again while it is in view', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const load = vi.fn(async () => { throw new Error('broken'); });
    const { trees } = setup(load);
    trees.moveTo(0, 0);
    await settle();
    trees.moveTo(10, 0);
    expect(trees.pending).toBe(0);
    expect(load).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
