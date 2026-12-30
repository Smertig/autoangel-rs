import type { MapScene, TreeModel } from 'autoangel';
import { normalizePath } from '@shared/util/path';
import type { TreeData, TreeKind } from './worker-protocol';

/** Between groups of leaves, in radians. In the game it differs from tree to tree. */
const PHASE_STEP = 2.4;

/** Trees by kind. The game's paths may differ only in case. */
export function groupTrees({ trees, tree_kinds }: Pick<MapScene, 'trees' | 'tree_kinds'>): TreeKind[] {
  const byPaths = new Map<string, TreeKind>();
  const kinds = tree_kinds.map(({ model_path, texture_path }) => {
    const [model, texture] = [normalizePath(model_path), normalizePath(texture_path)];
    const key = `${model}\n${texture}`;
    let kind = byPaths.get(key);
    if (!kind) byPaths.set(key, kind = { model, texture, positions: [] });
    return kind;
  });
  for (const { kind, pos: [x, y, z] } of trees) kinds[kind].positions.push([x, y, -z]);
  return [...byPaths.values()].filter((kind) => kind.positions.length > 0);
}

const mirrorZ = (values: Float32Array) => {
  for (let i = 2; i < values.length; i += 3) values[i] = -values[i];
  return values as Float32Array<ArrayBuffer>;
};

/**
 * Turn a tree to scene space. Fronds and leaves share a texture, so they become one crown:
 * all corners of a leaf are at its center, and the shader moves them apart on the screen.
 */
export function buildTree(model: TreeModel): TreeData {
  const { branches, fronds, leaves } = model;
  const centers = leaves.centers;
  const leafNormals = leaves.normals;
  const { groups } = leaves;
  const numFronds = fronds.positions.length / 3;
  const numLeaves = centers.length / 3;
  const numVertices = numFronds + numLeaves * 4;

  const positions = new Float32Array(numVertices * 3);
  const normals = new Float32Array(numVertices * 3);
  const uvs = new Float32Array(numVertices * 2);
  const corners = new Float32Array(numVertices * 2);
  const rocking = new Float32Array(numVertices * 3);
  const indices = new Uint32Array(fronds.indices.length + numLeaves * 6);
  positions.set(fronds.positions);
  normals.set(fronds.normals);
  uvs.set(fronds.uvs);
  uvs.set(leaves.uvs, numFronds * 2);
  corners.set(leaves.corners, numFronds * 2);
  indices.set(fronds.indices);
  for (let leaf = 0; leaf < numLeaves; leaf++) {
    const first = numFronds + leaf * 4;
    for (let vertex = first; vertex < first + 4; vertex++) {
      positions.set(centers.subarray(leaf * 3, leaf * 3 + 3), vertex * 3);
      normals.set(leafNormals.subarray(leaf * 3, leaf * 3 + 3), vertex * 3);
      rocking.set([groups[leaf] * PHASE_STEP, model.leafThrow, model.leafFrequency], vertex * 3);
    }
    indices.set([0, 1, 2, 0, 2, 3].map((i) => first + i), fronds.indices.length + leaf * 6);
  }

  // Reflecting Z leaves the triangles clockwise, while three.js takes them for the back.
  const barkIndices = branches.indices as Uint16Array<ArrayBuffer>;
  for (let i = 0; i < barkIndices.length; i += 3) {
    [barkIndices[i + 1], barkIndices[i + 2]] = [barkIndices[i + 2], barkIndices[i + 1]];
  }
  return {
    barkTexture: model.barkTexture,
    bark: {
      positions: mirrorZ(branches.positions),
      normals: mirrorZ(branches.normals),
      uvs: branches.uvs as Float32Array<ArrayBuffer>,
      indices: barkIndices,
    },
    crown: { positions: mirrorZ(positions), normals: mirrorZ(normals), uvs, corners, rocking, indices },
  };
}
