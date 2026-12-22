import type { Object3D, Texture } from 'three';
import { decalBlendingProps } from './decal/blend';
import { createElementTexture } from './element-texture';
import type { GfxElement } from '../gfx/types';

export type Vec3 = [number, number, number];

/** Textured triangle strip whose rows (pairs of vertices) change every frame. */
export interface RibbonMesh {
  readonly object3D: Object3D;
  /** Write row `i`: its two edge points with their UVs, and the row's opacity. */
  setRow(
    i: number, a: Vec3, b: Vec3,
    uvA: readonly [number, number], uvB: readonly [number, number], alpha: number,
  ): void;
  /** Publish the first `rows` rows, tinted with an ARGB color times `alpha`.
   *  `localMs` drives the texture animation. */
  commit(rows: number, color: number, alpha: number, localMs: number): void;
  /** Leaves `source` alone; it belongs to the caller. */
  dispose(): void;
}

export function createRibbonMesh(
  maxRows: number,
  element: GfxElement,
  source: Texture,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  three: any,
): RibbonMesh {
  const THREE = three;
  const texture = createElementTexture(source, element, THREE);
  const material = new THREE.MeshBasicMaterial({
    map: texture.map,
    vertexColors: true, // white; only the per-vertex alpha is used
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    ...decalBlendingProps(element.src_blend, element.dest_blend, THREE),
  });

  const positions = new Float32Array(maxRows * 6);
  const uvs = new Float32Array(maxRows * 4);
  const colors = new Float32Array(maxRows * 8).fill(1);
  const geometry = new THREE.BufferGeometry();
  const attributes = [
    new THREE.BufferAttribute(positions, 3),
    new THREE.BufferAttribute(uvs, 2),
    new THREE.BufferAttribute(colors, 4),
  ];
  ['position', 'uv', 'color'].forEach((name, i) => geometry.setAttribute(name, attributes[i]));
  const index: number[] = [];
  for (let v = 0; v + 3 < maxRows * 2; v += 2) index.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
  geometry.setIndex(index);
  geometry.setDrawRange(0, 0);

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false; // bounds change every frame

  return {
    object3D: mesh,
    setRow(i, a, b, uvA, uvB, alpha) {
      positions.set(a, i * 6);
      positions.set(b, i * 6 + 3);
      uvs.set(uvA, i * 4);
      uvs.set(uvB, i * 4 + 2);
      colors[i * 8 + 3] = colors[i * 8 + 7] = alpha;
    },
    commit(rows, color, alpha, localMs) {
      for (const attribute of attributes) attribute.needsUpdate = true;
      geometry.setDrawRange(0, Math.max(0, rows - 1) * 6);
      material.color.setRGB(
        ((color >>> 16) & 0xff) / 255, ((color >>> 8) & 0xff) / 255, (color & 0xff) / 255,
      );
      material.opacity = ((color >>> 24) & 0xff) / 255 * alpha;
      texture.update(localMs);
    },
    dispose() {
      texture.dispose();
      geometry.dispose();
      material.dispose();
      mesh.removeFromParent();
    },
  };
}
