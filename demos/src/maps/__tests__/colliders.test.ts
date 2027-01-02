import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { Colliders } from '../colliders';
import type { BuildingPose } from '../worker-protocol';

const file: BuildingPose = { pos: [0, 0, 0], dir: [0, 0, 1], up: [0, 1, 0] };

it('follows buildings that are moved, selected and deleted', async () => {
  const scene = new THREE.Scene();
  const poses = new Map<number, BuildingPose | null>();
  const colliders = new Colliders(THREE, {
    grid: { rows: 1, cols: 1, blockSize: 64 },
    radius: 100,
    scene,
    load: async () => [1, 2].map((id) => ({
      id, pose: file, triangles: new Float32Array(9).fill(1), edges: new Float32Array(6).fill(1),
    })),
    getPose: (id) => poses.get(id),
    onChange: () => {},
  });
  colliders.moveTo(0, 0);
  await vi.waitFor(() => expect(scene.children).toHaveLength(4));
  const faces = scene.children.filter((object): object is THREE.Mesh => object instanceof THREE.Mesh);
  const at = ({ matrix }: THREE.Object3D) => new THREE.Vector3(1, 1, 1).applyMatrix4(matrix).toArray();

  colliders.update(2);
  expect(at(faces[0])).toEqual([1, 1, 1]);
  expect((faces[1].material as THREE.Material).opacity).toBeGreaterThan((faces[0].material as THREE.Material).opacity);

  poses.set(1, { ...file, pos: [10, 0, 5] }).set(2, null);
  colliders.update(null);
  // Z of the scene is the opposite.
  expect(at(faces[0])).toEqual([11, 1, -4]);
  expect(faces.map(({ visible }) => visible)).toEqual([true, false]);

  poses.clear();
  colliders.update(null);
  expect(at(faces[0])).toEqual([1, 1, 1]);
  expect(faces[1].visible).toBe(true);

  colliders.dispose();
  expect(scene.children).toHaveLength(0);
});
