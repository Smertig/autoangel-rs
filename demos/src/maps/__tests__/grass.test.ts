import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { PackageView } from '@shared/package';
import type { AutoangelModule } from '../../types/autoangel';
import { Fades } from '../fades';
import { Grass } from '../grass';
import type { GroundMaterials } from '../ground-materials';
import type { TextureLoader } from '../texture-loader';
import type { GrassPatch } from '../worker-protocol';

const settle = () => new Promise((resolve) => setTimeout(resolve));
const FAR = new THREE.Vector3(5000, 0, 0);

/** A tuft in the middle of every block of 64 meters, at the height of 10. */
function setup({ missing = false, softness = 0.5 } = {}) {
  const ground = new THREE.ShaderMaterial();
  const held: string[] = [];
  const scene = new THREE.Scene();
  const map = new THREE.Texture();
  const disposed = vi.fn();
  map.addEventListener('dispose', disposed);
  const load = vi.fn(async (row: number, col: number): Promise<GrassPatch[]> => [
    { kind: 0, tufts: new Float32Array([(col - 49.5) * 64, 10, (row - 49.5) * 64, 0, 2, 7]) },
  ]);
  const read = vi.fn(async () => (missing ? null : new Uint8Array()));
  const loadTexture = vi.fn(async (_path: string) => map);
  const onChange = vi.fn();
  const mesh = { texture: 'Leaf.dds', positions: [[0, 0, 0], [3, 0, 0], [0, 4, 0]], uvs: [[0, 0], [1, 0], [0, 1]], indices: [0, 1, 2] };
  const grass = new Grass(THREE, {
    grid: { rows: 100, cols: 100, blockSize: 64 },
    kinds: [{ model: 'grasses/a/leaf.mox', range: 100, softness }],
    scene, load, onChange,
    ground: {
      acquire: (row: number, col: number) => { held.push(`${row}:${col}`); return ground; },
      release: (row: number, col: number) => { held.splice(held.indexOf(`${row}:${col}`), 1); },
    } as unknown as GroundMaterials,
    wasm: { parseMox: () => ({ meshes: [mesh] }) } as unknown as AutoangelModule,
    pkg: { read } as unknown as PackageView,
    textures: { load: loadTexture } as unknown as TextureLoader,
    fades: new Fades(true),
  });
  /** Let everything load that the camera needs at this place. */
  const look = async (eye: THREE.Vector3) => {
    for (let i = 0; i < 20; i++) {
      grass.update(eye, 0.016);
      await settle();
    }
  };
  const lit = () => { ground.uniforms.lightMap = { value: new THREE.Texture() }; };
  const visible = () => scene.children.filter((child) => child.visible) as THREE.Mesh[];
  return { grass, scene, held, read, loadTexture, disposed, onChange, look, lit, visible };
}

describe('Grass', () => {
  it('waits for the light of the ground, then shows only what is near', async () => {
    const { look, lit, visible, loadTexture, read, scene } = setup();
    await look(new THREE.Vector3(-32, 12, -32));
    expect(scene.children).toHaveLength(0);
    lit();
    await look(new THREE.Vector3(-32, 12, -32));
    // The own block and those at its sides; the ones at the corners are 90 meters away.
    expect(visible()).toHaveLength(5);
    expect(read).toHaveBeenCalledTimes(1);
    expect(loadTexture).toHaveBeenCalledExactlyOnceWith('grasses/a/textures/leaf.dds');
  });

  it('loads no models while the camera is high above', async () => {
    const { look, lit, read, visible } = setup();
    lit();
    await look(new THREE.Vector3(-32, 500, -32));
    expect(read).not.toHaveBeenCalled();
    await look(new THREE.Vector3(-32, 12, -32));
    expect(visible()).toHaveLength(5);
    await look(new THREE.Vector3(-32, 500, -32));
    expect(visible()).toHaveLength(0);
  });

  it('keeps whole tufts in the bounds that decide whether to draw', async () => {
    const { look, lit, visible } = setup();
    lit();
    await look(new THREE.Vector3(-32, 12, -32));
    const { center, radius } = visible()[0].geometry.boundingSphere!;
    expect(center.y).toBe(10);
    expect(radius).toBeGreaterThanOrEqual(8); // The farthest vertex is 4 meters away, and the scale is 2.
  });

  it('adds one mesh in a frame when time is short', async () => {
    const { grass, look, lit, onChange, scene } = setup();
    const eye = new THREE.Vector3(-32, 12, -32);
    await look(eye);
    lit();
    let now = 0;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => (now += 100));
    onChange.mockClear();
    for (let count = 1; count <= 5; count++) {
      grass.update(eye, 0.016);
      expect(scene.children).toHaveLength(count);
      expect(onChange).toHaveBeenCalledTimes(count);
    }
    grass.update(eye, 0.016);
    expect(onChange).toHaveBeenCalledTimes(5);
    clock.mockRestore();
  });

  it('frees everything when the camera leaves', async () => {
    const { look, lit, scene, held, disposed } = setup();
    lit();
    await look(new THREE.Vector3(-32, 12, -32));
    expect(held.length).toBeGreaterThan(0);
    await look(FAR);
    expect(scene.children).toHaveLength(0);
    expect(held).toEqual([]);
    expect(disposed).toHaveBeenCalledTimes(1);
  });

  it('asks for a missing model once and goes on without it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { grass, look, lit, read, scene } = setup({ missing: true });
    lit();
    await look(new THREE.Vector3(-32, 12, -32));
    expect(read).toHaveBeenCalledTimes(1);
    expect(grass.pending).toBe(0);
    expect(scene.children).toHaveLength(0);
    warn.mockRestore();
  });

  it('sways while it is drawn, with one wind for all', async () => {
    const { grass, look, lit, visible } = setup();
    const eye = new THREE.Vector3(-32, 12, -32);
    /** What the renderer does with meshes in the frustum. */
    const draw = (mesh: THREE.Mesh) => (mesh.onBeforeRender as () => void)();
    lit();
    await look(eye);
    const [first, second] = visible().map((mesh) => (mesh.material as THREE.ShaderMaterial).uniforms);
    expect(second.sway).toBe(first.sway);
    const newest = () => first.sway.value.at(-1);

    grass.update(eye, 0.016);
    expect(grass.active).toBe(false);
    draw(visible()[0]);
    expect(grass.active).toBe(true);
    const before = newest();
    grass.update(eye, 0.016);
    expect(newest()).not.toBe(before);
    // The camera turned away.
    expect(grass.active).toBe(false);
    const after = newest();
    grass.update(eye, 0.016);
    expect(newest()).toBe(after);
  });

  it('bends the tip by the softness of its kind', async () => {
    const { look, lit, visible } = setup({ softness: 0.5 });
    lit();
    await look(new THREE.Vector3(-32, 12, -32));
    const { bend } = (visible()[0].material as THREE.ShaderMaterial).uniforms;
    expect(bend.value * 4 ** 2).toBe(0.5); // The model is 4 meters high.
  });

  it('keeps the page still when no kind is soft', async () => {
    const { grass, look, lit, visible } = setup({ softness: 0 });
    lit();
    await look(new THREE.Vector3(-32, 12, -32));
    for (const mesh of visible()) (mesh.onBeforeRender as () => void)();
    expect(grass.active).toBe(false);
  });

  it('asks for no frames once everything is there', async () => {
    const { grass, look, lit, onChange } = setup();
    lit();
    await look(new THREE.Vector3(-32, 12, -32));
    onChange.mockClear();
    grass.update(new THREE.Vector3(-32, 12, -32), 0.016);
    await settle();
    expect(onChange).not.toHaveBeenCalled();
  });
});
