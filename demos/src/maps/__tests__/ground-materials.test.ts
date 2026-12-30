import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Fades } from '../fades';
import { GroundMaterials } from '../ground-materials';
import { createTerrainMaterial } from '../terrain-material';
import type { TextureLoader } from '../texture-loader';
import type { GroundData } from '../worker-protocol';

const layer = (texture: string) => ({ texture, projection: 1, scale: [0.1, 0.1] as [number, number] });
const square = (...textures: string[]): GroundData => ({
  layers: textures.map(layer),
  maskSize: 1,
  masks: textures.length > 1 ? [new Uint8Array(4)] : [],
  light: null,
});

function setup(load: (row: number, col: number) => Promise<GroundData>) {
  const disposed: string[] = [];
  const read = vi.fn(async (path: string) => {
    const texture = new THREE.Texture();
    texture.addEventListener('dispose', () => disposed.push(path));
    return texture;
  });
  const onLoad = vi.fn();
  const ground = new GroundMaterials(THREE, {
    base: createTerrainMaterial(THREE, [0, 100], new THREE.Vector3(0, 1, 0), 1),
    groundBlocks: 4, blockSize: 64, width: 1024, length: 1024, fades: new Fades(true), load, onLoad,
  });
  const loader = { load: read } as unknown as TextureLoader;
  return { ground, loader, read, disposed, onLoad };
}

describe('GroundMaterials', () => {
  it('uses one material for the blocks of a square', () => {
    const { ground } = setup(async () => square('a'));
    expect(ground.acquire(0, 0)).toBe(ground.acquire(3, 3));
    expect(ground.acquire(0, 4)).not.toBe(ground.acquire(0, 0));
  });

  it('loads squares shown before the archives were ready', async () => {
    const { ground, loader, onLoad } = setup(async () => square('a', 'b'));
    const material = ground.acquire(5, 0) as THREE.ShaderMaterial;
    expect(material.defines.LAYERS).toBeUndefined();
    ground.start(loader);
    expect(ground.pending).toBe(1);
    await vi.waitFor(() => expect(onLoad).toHaveBeenCalled());
    expect(ground.pending).toBe(0);
    expect(material.defines).toMatchObject({ LAYERS: 2, MASKS: 1 });
    expect(material.uniforms.square.value).toEqual(new THREE.Vector3(-512, -256, 256));
    expect(material.fragmentShader).toContain('ground = mix(');
  });

  it('keeps a texture until the last square that uses it is gone', async () => {
    const { ground, loader, read, disposed, onLoad } = setup(async (_, col) =>
      col === 0 ? square('a', 'b') : square('b'));
    ground.start(loader);
    ground.acquire(0, 0);
    ground.acquire(0, 4);
    await vi.waitFor(() => expect(onLoad).toHaveBeenCalledTimes(2));
    expect(read).toHaveBeenCalledTimes(2);

    ground.release(0, 0);
    await vi.waitFor(() => expect(disposed).toEqual(['a']));
    ground.release(0, 4);
    await vi.waitFor(() => expect(disposed).toEqual(['a', 'b']));
  });

  it('asks again for a texture that failed when another square needs it', async () => {
    const { ground, loader, read, onLoad } = setup(async () => square('a'));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    read.mockRejectedValueOnce(new Error('offline'));
    ground.start(loader);
    const failed = ground.acquire(0, 0) as THREE.ShaderMaterial;
    await vi.waitFor(() => expect(onLoad).toHaveBeenCalledTimes(1));
    expect(failed.defines.LAYERS).toBeUndefined();

    const next = ground.acquire(0, 4) as THREE.ShaderMaterial;
    await vi.waitFor(() => expect(next.defines.LAYERS).toBe(1));
  });

  it('frees textures that arrive after the square is gone', async () => {
    const { ground, loader, read, disposed, onLoad } = setup(async () => square('a'));
    let arrive!: () => void;
    const load = read.getMockImplementation()!;
    read.mockImplementation(async (path) => {
      await new Promise<void>((resolve) => { arrive = resolve; });
      return load(path);
    });
    ground.start(loader);
    ground.acquire(0, 0);
    await vi.waitFor(() => expect(read).toHaveBeenCalled());
    ground.release(0, 0);
    arrive();
    await vi.waitFor(() => expect(disposed).toEqual(['a']));
    await vi.waitFor(() => expect(onLoad).toHaveBeenCalled());
  });
});
