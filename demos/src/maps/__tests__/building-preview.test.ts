import type { BmdModel } from 'autoangel';
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { BuildingPreview, poseChange } from '../building-preview';
import { mergeBuildings } from '../merge-buildings';
import type { BuildingPose, MergedPart } from '../worker-protocol';

const from: BuildingPose = { pos: [10, 20, 30], dir: [0, 0, 1], up: [0, 1, 0] };
const from15: BuildingPose = { ...from, size: 1.5 };
const to: BuildingPose = { pos: [-5, 22, 7], dir: [0.6, 0, 0.8], up: [0, 1, 0], size: 2 };

/** Three buildings with one texture, the second of them at `pose`. */
function merge(pose: BuildingPose): MergedPart {
  const model = {
    scale: [2, 3, 4], ...from, collide_only: false,
    meshes: [{
      texture_map: 'a.dds', color: [1, 1, 1], indices: [0, 1, 2],
      positions: [[0, 0, 0], [1, 0, 0], [0, 1, 1]], normals: [[0, 1, 0], [0, 1, 0], [0, 1, 0]],
      uvs: [[0, 0], [1, 0], [0, 1]], day_colors: [0, 0, 0], night_colors: [0, 0, 0],
    }],
  };
  return mergeBuildings(
    [from, pose, from].map((pose, id) => ({ id, data: new Uint8Array(), pose })), () => model as unknown as BmdModel,
  ).parts[0];
}

function createMesh({ positions, indices, owners, texture }: MergedPart): THREE.Mesh {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  const mesh = new THREE.Mesh(geometry);
  mesh.userData = { owners, texture };
  return mesh;
}

/** Corners of the triangles that are not empty. */
function corners(mesh: THREE.Mesh): number[][] {
  const index = [...mesh.geometry.index!.array];
  const triangles = index.flatMap((_, i) => (i % 3 === 0 && index[i] !== index[i + 1] ? [index.slice(i, i + 3)] : []));
  return triangles.flat().map((i) =>
    new THREE.Vector3().fromBufferAttribute(mesh.geometry.getAttribute('position') as THREE.BufferAttribute, i)
      .applyMatrix4(mesh.matrix).toArray());
}

it.each([['', from], ['resized before', from15]])('shows one building of a block where it would be after the move, and puts it back %s', (_, from) => {
  const block = createMesh(merge(from));
  const before = corners(block);
  const scene = new THREE.Scene();
  const used: string[] = [];
  const materials = {
    acquire: (path: string) => { used.push(path); return new THREE.Material(); },
    release: (path: string) => { used.splice(used.indexOf(path), 1); },
  };

  const preview = new BuildingPreview(THREE, scene, materials, 1, [block]);
  preview.place(poseChange(THREE, from, to));
  expect(corners(block)).toEqual([...before.slice(0, 3), ...before.slice(6)]);
  const moved = corners(createMesh(merge(to))).slice(3, 6);
  corners(scene.children[0] as THREE.Mesh).flat().forEach((v, i) => expect(v).toBeCloseTo(moved.flat()[i], 4));
  expect(used).toEqual(['a.dds']);

  preview.dispose(true);
  expect(corners(block)).toEqual(before);
  expect([scene.children, used]).toEqual([[], []]);
});
