import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Sky } from '../sky';
import type { TextureLoader } from '../texture-loader';

const paths = (name: string) => [`${name}\\Top.bmp`, `${name}\\Front.dds`, `${name}\\Back.dds`];
const zone = (day: string, night = day, transition_ms = 1000) => ({ day: paths(day), night: paths(night), transition_ms });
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
    sky.update(zone('a'), 0, 0, 0.1);
    await settle();
    for (let i = 0; i < 20; i++) sky.update(zone('a'), 0, 0, 0.1);
    expect(uniforms.shown.value).toBe(1);

    sky.update(zone('b'), 0, 0, 0.1);
    await settle();
    expect(names('clouds')).toEqual(['textures/sky/a/top.bmp', 'textures/sky/b/top.bmp']);
    sky.update(zone('b'), 0, 0, 0.1);
    expect(uniforms.shown.value).toBeCloseTo(0.1);

    const freed = vi.fn();
    uniforms.front.value[0].addEventListener('dispose', freed);
    // A zone that is entered meanwhile waits for its turn.
    for (let i = 0; i < 20; i++) {
      sky.update(zone('c'), 0, 0, 0.1);
      await settle();
    }
    expect(names('back')).toEqual(['textures/sky/b/back.dds', 'textures/sky/c/back.dds']);
    expect(freed).toHaveBeenCalled();
  });

  it('follows the night, half of which passes under the sky of the day', async () => {
    const { sky, load, uniforms, names } = setUp();
    const play = async (at: ReturnType<typeof zone>, night: number, seconds = 3) => {
      for (let t = 0; t < seconds; t += 0.1) {
        sky.update(at, night, 0, 0.1);
        await settle();
      }
    };
    /** How much of the sky with this name is visible. */
    const seen = (name: string) => names('clouds')
      .reduce((sum: number, path: string, i: number) =>
        sum + (path?.includes(`/${name}/`) ? Math.abs(1 - i - uniforms.shown.value) : 0), 0);
    await play(zone('a', 'dark'), 0);
    expect(load).toHaveBeenCalledTimes(3);
    await play(zone('a', 'dark'), 0.5);
    expect(load).toHaveBeenCalledTimes(6);
    expect([seen('a'), seen('dark')]).toEqual([1, 0]);
    await play(zone('a', 'dark'), 0.75);
    expect(seen('dark')).toBeCloseTo(0.5);
    await play(zone('a', 'dark'), 1);
    expect(seen('dark')).toBe(1);
    await play(zone('a', 'dark'), 0.6);
    expect(seen('dark')).toBeCloseTo(0.2);

    // The next zone takes over from what is seen more, without showing the night again.
    let most = 0;
    for (let i = 0; i < 40; i++) {
      await play(zone('b', 'black'), 0, 0.1);
      most = Math.max(most, seen('dark'));
    }
    expect(most).toBeLessThan(0.25);
    expect(seen('b')).toBe(1);
  });

  it('has the sky of the night ready before it is needed', async () => {
    const { sky, load } = setUp();
    sky.night = true;
    for (let i = 0; i < 30; i++) {
      sky.update(zone('a', 'dark'), 0, 0, 0.1);
      await settle();
    }
    expect(load).toHaveBeenCalledTimes(6);
  });

  it('is not ready for the night until its sky has loaded after that of the day has appeared', async () => {
    const { sky, load } = setUp();
    const down = new THREE.PerspectiveCamera(48);
    down.rotation.x = -1;
    sky.update(zone('a', 'dark'), 0, 0, 0.1);
    await settle();
    sky.night = true;
    let frames = 0;
    do {
      sky.update(zone('a', 'dark'), 0, 0, 0.1);
      if (load.mock.calls.length === 3) {
        // It appears even when the camera looks down, or the night would never come.
        expect([sky.pending, sky.active(down)]).toEqual([1, true]);
        frames++;
      }
      await settle();
    } while (load.mock.calls.length === 3 && frames < 50);
    expect(frames).toBeGreaterThan(5);
    expect(load).toHaveBeenLastCalledWith('textures/sky/dark/back.dds');
    sky.update(zone('a', 'dark'), 0, 0, 0.1);
    expect([sky.pending, sky.active(down)]).toEqual([0, false]);
  });

  it('leaves out a texture that is missing', async () => {
    const { sky, names } = setUp('textures/sky/a/top.bmp');
    sky.update(zone('a'), 0, 0, 0.1);
    await settle();
    expect(names('clouds')).toEqual([undefined, undefined]);
    expect(names('front')[1]).toBe('textures/sky/a/front.dds');
    expect(sky.pending).toBe(0);
    // Without clouds nothing moves once the sky has appeared.
    const camera = new THREE.PerspectiveCamera(48);
    expect(sky.active(camera)).toBe(true);
    for (let i = 0; i < 20; i++) sky.update(zone('a'), 0, 0, 0.1);
    expect(sky.active(camera)).toBe(false);
  });

  it('loads nothing and does not move over the drawn map, without zones, or below the horizon', async () => {
    const { sky, load } = setUp();
    const camera = new THREE.PerspectiveCamera(48);
    sky.update(zone('a'), 0, 1, 0.1);
    sky.update(null, 0, 1, 0.1);
    expect(load).not.toHaveBeenCalled();
    expect(sky.active(camera)).toBe(false);

    sky.update(zone('a'), 0, 0.5, 0.1);
    await settle();
    expect(sky.active(camera)).toBe(true);
    camera.rotation.x = -1;
    expect(sky.active(camera)).toBe(false);
  });
});
