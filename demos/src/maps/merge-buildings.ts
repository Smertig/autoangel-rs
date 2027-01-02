import type { BmdModel } from 'autoangel';
import { normalizePath } from '@shared/util/path';
import type { BuildingModel, MergedBuildings, MergedPart, Vec3 } from './worker-protocol';

type Mesh = BmdModel['meshes'][number];

function normalize([x, y, z]: readonly number[]): Vec3 {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
}

/** Columns of the model's rotation: right, up and forward. */
function basis(model: BmdModel): [Vec3, Vec3, Vec3] {
  const dir = normalize(model.dir);
  const up = normalize(model.up);
  const right = normalize([
    up[1] * dir[2] - up[2] * dir[1],
    up[2] * dir[0] - up[0] * dir[2],
    up[0] * dir[1] - up[1] * dir[0],
  ]);
  return [right, up, dir];
}

/** The middle of the bounds of a model, with the scale in its file but before it is resized, turned and moved. */
function middleOf({ meshes, scale }: BmdModel): Vec3 {
  const [min, max] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (const { positions, indices } of meshes) {
    if (indices.length === 0) continue;
    for (const position of positions) {
      for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k], position[k]);
        max[k] = Math.max(max[k], position[k]);
      }
    }
  }
  return min.map((v, k) => ((v + max[k]) / 2) * scale[k]) as Vec3;
}

/** Bake the transforms of buildings into their vertices and join meshes by texture. */
export function mergeBuildings(
  models: BuildingModel[],
  parse: (data: Uint8Array) => BmdModel,
): MergedBuildings {
  const byTexture = new Map<string, Array<{ id: number; model: BmdModel; size: number; mesh: Mesh }>>();
  const errors: string[] = [];
  const boxes = new Map<number, MergedBuildings['boxes'][number]>();

  for (const { id, data, pose } of models) {
    let model: BmdModel;
    const size = pose?.size ?? 1;
    try {
      model = { ...parse(data), ...(pose && { pos: pose.pos, dir: pose.dir, up: pose.up }) };
    } catch (e) {
      errors.push(`#${id}: ${e instanceof Error ? e.message : e}`);
      continue;
    }
    if (model.collide_only) continue;
    for (const mesh of model.meshes) {
      if (mesh.indices.length === 0) continue;
      const texture = normalizePath(mesh.texture_map);
      const same = byTexture.get(texture);
      if (same) same.push({ id, model, size, mesh });
      else byTexture.set(texture, [{ id, model, size, mesh }]);
      if (!boxes.has(id)) {
        const { pos, dir, up } = model;
        boxes.set(id, {
          id, min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity], pose: { pos, dir, up, size: pose?.size },
          middle: middleOf(model),
        });
      }
    }
  }

  const parts = [...byTexture].map(([texture, meshes]): MergedPart => {
    const numVertices = meshes.reduce((sum, { mesh }) => sum + mesh.positions.length, 0);
    const numIndices = meshes.reduce((sum, { mesh }) => sum + mesh.indices.length, 0);
    const positions = new Float32Array(numVertices * 3);
    const normals = new Float32Array(numVertices * 3);
    const uvs = new Float32Array(numVertices * 2);
    // Bytes cannot hold light that the color of a mesh makes brighter.
    const isBrighter = meshes.some(({ mesh }) => mesh.color.some((channel) => channel > 1));
    const [Colors, unit] = isBrighter ? [Float32Array, 1 / 255] as const : [Uint8Array, 1] as const;
    const colors = new Colors(numVertices * 3);
    const nightColors = new Colors(numVertices * 3);
    const indices = new Uint32Array(numIndices);
    const owners: MergedPart['owners'] = [];

    let vertex = 0;
    let index = 0;
    for (const { id, model, size, mesh } of meshes) {
      const [right, up, dir] = basis(model);
      const { pos } = model;
      const scale = model.scale.map((v) => v * size);
      const box = boxes.get(id)!;
      owners.push({ firstTriangle: index / 3, id });

      // Reflecting Z keeps the triangles clockwise as in Direct3D; three.js
      // expects the front to be counterclockwise.
      for (let i = 0; i < mesh.indices.length; i += 3) {
        indices[index++] = vertex + mesh.indices[i];
        indices[index++] = vertex + mesh.indices[i + 2];
        indices[index++] = vertex + mesh.indices[i + 1];
      }
      for (let i = 0; i < mesh.positions.length; i++, vertex++) {
        const p = mesh.positions[i];
        const n = mesh.normals[i];
        for (let k = 0; k < 3; k++) {
          const sign = k === 2 ? -1 : 1;
          const value = sign * (
            right[k] * p[0] * scale[0] + up[k] * p[1] * scale[1] + dir[k] * p[2] * scale[2] + pos[k]
          );
          positions[vertex * 3 + k] = value;
          normals[vertex * 3 + k] = sign * (right[k] * n[0] + up[k] * n[1] + dir[k] * n[2]);
          box.min[k] = Math.min(box.min[k], value);
          box.max[k] = Math.max(box.max[k], value);
        }
        uvs.set(mesh.uvs[i], vertex * 2);
        for (let k = 0; k < 3; k++) {
          const channel = (light: number) => ((light >> (16 - k * 8)) & 255) * mesh.color[k] * unit;
          colors[vertex * 3 + k] = channel(mesh.day_colors[i]);
          nightColors[vertex * 3 + k] = channel(mesh.night_colors[i]);
        }
      }
    }
    return { texture, positions, normals, uvs, colors, nightColors, indices, owners };
  });

  return { parts, boxes: [...boxes.values()], errors };
}
