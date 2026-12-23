import type { Texture } from 'three';
import { sampleAtlasFrame } from '../gfx/util/atlas';
import { createRawTexture } from './shader-patch';
import type { GfxElement } from '../../../types/autoangel';

export interface ElementTexture {
  readonly map: Texture;
  /** Advance the flipbook or the scrolling to `localMs`. */
  update(localMs: number): void;
  /** Frees only what this wrapper created; the source texture stays with its owner. */
  dispose(): void;
}

/**
 * Texture as one decal element shows it. `tex_row`/`tex_col` mean a flipbook
 * grid, or with `tile_mode` how many times the texture repeats across the
 * element while it scrolls by `tex_speed` (engine
 * `A3DGFXElement::CalcTexAnimation` / `TexAnimation`). Expects geometry whose
 * UV starts at the texture's first row, as in the engine.
 *
 * The UV transform lives on the three.js texture, while the preloaded one is
 * shared by every element using the file, so such elements get their own clone.
 */
export function createElementTexture(
  source: Texture,
  element: GfxElement,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  three: any,
): ElementTexture {
  if (element.warp) {
    // Warp textures are vectors.
    const raw = createRawTexture(source);
    const texture = createElementTexture(raw, { ...element, warp: 0 }, three);
    return { ...texture, dispose() { texture.dispose(); raw.dispose(); } };
  }
  const rows = Math.max(1, element.tex_row);
  const cols = Math.max(1, element.tex_col);
  const { tile_mode, tex_speed, u_reverse, v_reverse, uv_exchg } = element;
  if (rows * cols === 1 && !tile_mode && !u_reverse && !v_reverse && !uv_exchg) {
    return { map: source, update() {}, dispose() {} };
  }

  const map: Texture = source.clone();
  map.needsUpdate = true;
  if (tile_mode) map.wrapS = map.wrapT = three.RepeatWrapping;
  // Swapping U and V doesn't fit three's offset/repeat/rotation.
  map.matrixAutoUpdate = false;

  const update = (localMs: number) => {
    let u: number, v: number, uSize: number, vSize: number;
    if (tile_mode) {
      // Whole repeats look the same; dropping them keeps shader precision.
      u = (tex_speed[0] * localMs / 1000) % 1;
      v = (tex_speed[1] * localMs / 1000) % 1;
      uSize = cols;
      vSize = rows;
    } else {
      ({ offset: [u, v], repeat: [uSize, vSize] } =
        sampleAtlasFrame(rows, cols, element.tex_interval, localMs));
    }
    if (u_reverse) { u += uSize; uSize = -uSize; }
    if (v_reverse) { v += vSize; vSize = -vSize; }
    if (uv_exchg) map.matrix.set(0, vSize, v, uSize, 0, u, 0, 0, 1);
    else map.matrix.set(uSize, 0, u, 0, vSize, v, 0, 0, 1);
  };
  update(0);
  return { map, update, dispose: () => map.dispose() };
}
