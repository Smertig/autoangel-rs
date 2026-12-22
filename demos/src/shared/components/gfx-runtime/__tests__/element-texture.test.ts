import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createElementTexture } from '../element-texture';

const source = () => new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1);
const element = (over: Record<string, unknown>) =>
  ({ tex_row: 1, tex_col: 1, tex_interval: 50, tile_mode: 0, ...over }) as any;

describe('createElementTexture', () => {
  it('uses the shared texture as is for a plain 1x1 element', () => {
    const tex = source();
    expect(createElementTexture(tex, element({}), THREE).map).toBe(tex);
  });

  it('repeats a tiled texture and holds it still', () => {
    const t = createElementTexture(source(), element({ tile_mode: 1, tex_row: 2, tex_col: 3 }), THREE);
    t.update(125);
    expect(t.map.repeat.toArray()).toEqual([3, 2]);
    expect(t.map.offset.toArray()).toEqual([0, 0]);
    expect(t.map.wrapS).toBe(THREE.RepeatWrapping);
    expect(t.map.wrapT).toBe(THREE.RepeatWrapping);
  });

  it('keeps flipbook frames of elements sharing a texture apart', () => {
    const tex = source();
    const a = createElementTexture(tex, element({ tex_col: 2 }), THREE);
    const b = createElementTexture(tex, element({ tex_col: 4 }), THREE);
    a.update(50);
    b.update(150);
    expect([a.map.offset.x, a.map.repeat.x]).toEqual([0.5, 0.5]);
    expect([b.map.offset.x, b.map.repeat.x]).toEqual([0.75, 0.25]);
    expect(tex.repeat.toArray()).toEqual([1, 1]);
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
