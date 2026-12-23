import type { Object3D, Texture } from 'three';
import { decalBlendingProps } from './decal/blend';
import { createElementTexture } from './element-texture';
import { writeStoredColors } from './shader-patch';
import { makeWarpSurface } from './warp';
import type { GfxElement } from '../gfx/types';

export type Vec3 = [number, number, number];

/** Textured triangle strip whose rows (pairs of vertices) change every frame. */
export interface RibbonMesh {
  readonly object3D: Object3D;
  /** Make room for `rows` rows. Growing drops the rows written so far. */
  reserve(rows: number): void;
  /** Write row `i`: its two edge points with their UVs, and the row's color. */
  setRow(
    i: number, a: Vec3, b: Vec3,
    uvA: readonly [number, number], uvB: readonly [number, number],
    rgba: readonly [number, number, number, number],
  ): void;
  /** Publish the first `rows` rows, tinted with an ARGB color times `alpha`.
   *  `localMs` drives the texture animation. */
  commit(rows: number, color: number, alpha: number, localMs: number): void;
  /** Leaves `source` alone; it belongs to the caller. */
  dispose(): void;
}

export function createRibbonMesh(
  initialRows: number,
  element: GfxElement,
  source: Texture,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  three: any,
): RibbonMesh {
  const THREE = three;
  const texture = createElementTexture(source, element, THREE);
  const material = new THREE.MeshBasicMaterial({
    map: texture.map,
    vertexColors: true,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    ...decalBlendingProps(element.src_blend, element.dest_blend, THREE),
  });
  writeStoredColors(material);

  let maxRows = initialRows;
  let buffers = createBuffers(maxRows, THREE);

  const mesh = new THREE.Mesh(buffers.geometry, material);
  mesh.frustumCulled = false; // bounds change every frame
  if (element.warp) {
    makeWarpSurface(mesh, material, 'texture2D(map, vMapUv)', 'vec2(opacity * vColor.a)', THREE);
  }

  return {
    object3D: mesh,
    reserve(rows) {
      if (rows <= maxRows) return;
      maxRows = Math.max(rows, maxRows * 2);
      buffers.geometry.dispose();
      buffers = createBuffers(maxRows, THREE);
      mesh.geometry = buffers.geometry;
    },
    setRow(i, a, b, uvA, uvB, rgba) {
      const { positions, uvs, colors } = buffers;
      positions.set(a, i * 6);
      positions.set(b, i * 6 + 3);
      uvs.set(uvA, i * 4);
      uvs.set(uvB, i * 4 + 2);
      colors.set(rgba, i * 8);
      colors.set(rgba, i * 8 + 4);
    },
    commit(rows, color, alpha, localMs) {
      for (const attribute of buffers.attributes) attribute.needsUpdate = true;
      buffers.geometry.setDrawRange(0, Math.max(0, rows - 1) * 6);
      material.color.setRGB(
        ((color >>> 16) & 0xff) / 255, ((color >>> 8) & 0xff) / 255, (color & 0xff) / 255,
      );
      material.opacity = Math.min(1, ((color >>> 24) & 0xff) / 255 * alpha);
      texture.update(localMs);
    },
    dispose() {
      texture.dispose();
      buffers.geometry.dispose();
      material.dispose();
      mesh.removeFromParent();
    },
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function createBuffers(rows: number, THREE: any) {
  const positions = new Float32Array(rows * 6);
  const uvs = new Float32Array(rows * 4);
  const colors = new Float32Array(rows * 8);
  const geometry = new THREE.BufferGeometry();
  const attributes = [
    new THREE.BufferAttribute(positions, 3),
    new THREE.BufferAttribute(uvs, 2),
    new THREE.BufferAttribute(colors, 4),
  ];
  ['position', 'uv', 'color'].forEach((name, i) => geometry.setAttribute(name, attributes[i]));
  const index: number[] = [];
  for (let v = 0; v + 3 < rows * 2; v += 2) index.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
  geometry.setIndex(index);
  geometry.setDrawRange(0, 0);
  return { positions, uvs, colors, geometry, attributes };
}
