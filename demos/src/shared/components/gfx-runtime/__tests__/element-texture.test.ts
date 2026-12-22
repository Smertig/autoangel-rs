import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createElementTexture } from '../element-texture';

const source = () => new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1);
const element = (over: Record<string, unknown>) => ({
  tex_row: 1, tex_col: 1, tex_interval: 50,
  tile_mode: 0, tex_speed: [0, 0], u_reverse: 0, v_reverse: 0, uv_exchg: 0,
  ...over,
}) as any;
/** Texture coordinates sampled at the quad's (u, v). */
const at = (map: THREE.Texture, u: number, v: number) =>
  new THREE.Vector2(u, v).applyMatrix3(map.matrix).toArray();

describe('createElementTexture', () => {
  it('uses the shared texture as is for a plain 1x1 element', () => {
    const tex = source();
    expect(createElementTexture(tex, element({}), THREE).map).toBe(tex);
  });

  it('repeats a tiled texture and holds it still without a speed', () => {
    const t = createElementTexture(source(), element({ tile_mode: 1, tex_row: 2, tex_col: 3 }), THREE);
    t.update(125);
    expect(at(t.map, 0, 0)).toEqual([0, 0]);
    expect(at(t.map, 1, 1)).toEqual([3, 2]);
    expect(t.map.wrapS).toBe(THREE.RepeatWrapping);
    expect(t.map.wrapT).toBe(THREE.RepeatWrapping);
  });

  it('scrolls a tiled texture by tex_speed, wrapping whole repeats', () => {
    const t = createElementTexture(source(), element({ tile_mode: 1, tex_speed: [0.5, -0.25] }), THREE);
    t.update(1000);
    expect(at(t.map, 0, 0)).toEqual([0.5, -0.25]);
    t.update(9000);
    expect(at(t.map, 0, 0)).toEqual([0.5, -0.25]);
  });

  it('ignores tex_speed without tile_mode', () => {
    const t = createElementTexture(source(), element({ tex_col: 2, tex_interval: 0, tex_speed: [0.5, 0.5] }), THREE);
    t.update(1000);
    expect(at(t.map, 0, 0)).toEqual([0, 0]);
  });

  it('mirrors each axis, then swaps U and V', () => {
    const over = { tile_mode: 1, tex_row: 2, tex_col: 3, u_reverse: 1 };
    const reversed = createElementTexture(source(), element(over), THREE);
    expect(at(reversed.map, 0, 0)).toEqual([3, 0]);
    expect(at(reversed.map, 1, 1)).toEqual([0, 2]);
    const swapped = createElementTexture(source(), element({ ...over, uv_exchg: 1 }), THREE);
    expect(at(swapped.map, 0, 0)).toEqual([0, 3]);
    expect(at(swapped.map, 1, 0)).toEqual([0, 0]);
    expect(at(swapped.map, 0, 1)).toEqual([2, 3]);
  });

  it('keeps flipbook frames of elements sharing a texture apart', () => {
    const tex = source();
    const a = createElementTexture(tex, element({ tex_col: 2 }), THREE);
    const b = createElementTexture(tex, element({ tex_col: 4 }), THREE);
    a.update(50);
    b.update(150);
    expect([at(a.map, 0, 0)[0], at(a.map, 1, 0)[0]]).toEqual([0.5, 1]);
    expect([at(b.map, 0, 0)[0], at(b.map, 1, 0)[0]]).toEqual([0.75, 1]);
    expect(at(tex, 1, 1)).toEqual([1, 1]);
  });

  it('dispose frees its clone but not the shared texture', () => {
    const tex = source();
    const freed: string[] = [];
    tex.addEventListener('dispose', () => freed.push('source'));
    const t = createElementTexture(tex, element({ tex_col: 2 }), THREE);
    t.map.addEventListener('dispose', () => freed.push('clone'));
    t.dispose();
    expect(freed).toEqual(['clone']);
  });
});
