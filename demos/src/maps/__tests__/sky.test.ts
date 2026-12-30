import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Sky } from '../sky';
import type { TextureLoader } from '../texture-loader';

const zone = (name: string, transition_ms = 1000) => ({
  day: { sky_paths: [`${name}\\Top.bmp`, `${name}\\Front.dds`, `${name}\\Back.dds`] }, transition_ms,
});
const settle = () => new Promise((resolve) => setTimeout(resolve));

function setUp(missing = '') {
  const load = vi.fn(async (path: string) => {
    const texture = new THREE.Texture();
    texture.name = path;
    return path === missing ? null : texture;
  });
  const sky = new Sky(THREE, () => {});
  sky.start({ load } as unknown as TextureLoader);
  const { uniforms } = sky.mesh.material as THREE.ShaderMaterial;
  const names = (layer: string) => uniforms[layer].value.map((texture: THREE.Texture | null) => texture?.name);
  return { sky, load, uniforms, names };
}

describe('Sky', () => {
  it('shows the next sky over the old one in the time of the zone, then frees the old one', async () => {
    const { sky, uniforms, names } = setUp();
    sky.update(zone('a'), 0, 0.1);
    await settle();
    for (let i = 0; i < 20; i++) sky.update(zone('a'), 0, 0.1);
    expect(uniforms.shown.value).toBe(1);

    sky.update(zone('b'), 0, 0.1);
    await settle();
    expect(names('clouds')).toEqual(['textures/sky/a/top.bmp', 'textures/sky/b/top.bmp']);
    sky.update(zone('b'), 0, 0.1);
    expect(uniforms.shown.value).toBeCloseTo(0.1);

    const freed = vi.fn();
    uniforms.front.value[0].addEventListener('dispose', freed);
    // A zone that is entered meanwhile waits for its turn.
    for (let i = 0; i < 20; i++) {
      sky.update(zone('c'), 0, 0.1);
      await settle();
    }
    expect(names('back')).toEqual(['textures/sky/b/back.dds', 'textures/sky/c/back.dds']);
    expect(freed).toHaveBeenCalled();
  });

  it('leaves out a texture that is missing', async () => {
    const { sky, names } = setUp('textures/sky/a/top.bmp');
    sky.update(zone('a'), 0, 0.1);
    await settle();
    expect(names('clouds')).toEqual([undefined, undefined]);
    expect(names('front')[1]).toBe('textures/sky/a/front.dds');
    expect(sky.pending).toBe(0);
    // Without clouds nothing moves once the sky has appeared.
    const camera = new THREE.PerspectiveCamera(48);
    expect(sky.active(camera)).toBe(true);
    for (let i = 0; i < 20; i++) sky.update(zone('a'), 0, 0.1);
    expect(sky.active(camera)).toBe(false);
  });

  it('loads nothing and does not move over the drawn map, without zones, or below the horizon', async () => {
    const { sky, load } = setUp();
    const camera = new THREE.PerspectiveCamera(48);
    sky.update(zone('a'), 1, 0.1);
    sky.update(null, 1, 0.1);
    expect(load).not.toHaveBeenCalled();
    expect(sky.active(camera)).toBe(false);

    sky.update(zone('a'), 0.5, 0.1);
    await settle();
    expect(sky.active(camera)).toBe(true);
    camera.rotation.x = -1;
    expect(sky.active(camera)).toBe(false);
  });
});
