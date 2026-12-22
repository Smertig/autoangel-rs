import type { Texture } from 'three';
import { sampleAtlasFrame } from '../gfx/util/atlas';
import type { GfxElement } from '../../../types/autoangel';

export interface ElementTexture {
  readonly map: Texture;
  /** Select the flipbook frame for `localMs`; no-op for other textures. */
  update(localMs: number): void;
  /** Frees only what this wrapper created; the source texture stays with its owner. */
  dispose(): void;
}

/**
 * Texture as one decal element shows it. `tex_row`/`tex_col` mean a flipbook
 * grid, or with `tile_mode` how many times the texture repeats across the
 * element (engine `A3DGFXElement::CalcTexAnimation`).
 *
 * Offset and repeat live on the three.js texture, while the preloaded one is
 * shared by every element using the file, so such elements get their own clone.
 *
 * TODO: tiled textures should also scroll by the element's TexSpeed, which the
 * parser doesn't expose yet.
 */
export function createElementTexture(
  source: Texture,
  element: GfxElement,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  three: any,
): ElementTexture {
  const rows = Math.max(1, element.tex_row);
  const cols = Math.max(1, element.tex_col);
  if (rows * cols === 1) return { map: source, update() {}, dispose() {} };

  const map: Texture = source.clone();
  map.needsUpdate = true;
  const dispose = () => map.dispose();

  if (element.tile_mode) {
    map.wrapS = map.wrapT = three.RepeatWrapping;
    map.repeat.set(cols, rows);
    return { map, update() {}, dispose };
  }

  const update = (localMs: number) => {
    const atlas = sampleAtlasFrame(rows, cols, element.tex_interval, localMs);
    map.offset.fromArray(atlas.offset);
    map.repeat.fromArray(atlas.repeat);
  };
  update(0);
  return { map, update, dispose };
}
