import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { hlslTextureFiles, sampleParam, withShaderTexture } from '../hlsl-shader';
import { spawnElementRuntime } from '../registry';
import { minimalParticleElement, minimalSpawnOpts } from './_fixtures';

const DIR = 'gfx\\textures\\';
const key = (time: number, value: number) => ({ time, value });
const param = (name: string, default_value: number, ...keys: ReturnType<typeof key>[]) =>
  ({ name, value_type: 'float', channels: [{ default_value, keys }] });

const disturb = (over: object = {}) => ({
  path: 'shaders\\2.2\\hlsl\\gfx2\\粒子扰动复杂.hlslp',
  textures: [
    { sampler: 'sBase', path: `${DIR}base.dds` },
    { sampler: 'sDisturb1', path: `${DIR}noise.dds` },
    { sampler: 'sDisturb2', path: `${DIR}noise.dds` },
    { sampler: 'sMask', path: `${DIR}sub\\mask.dds` },
  ],
  params: [param('g_AlphaPower', 0, key(0, 0), key(1000, 1)), param('g_Unknown; evil()', 1)],
  ...over,
});

const element = (over: object = {}) => ({
  ...minimalParticleElement(), type_id: 100, name: 'd', tex_file: '',
  body: { kind: 'decal', width: 1, height: 1 }, hlsl_shader: disturb(), ...over,
}) as any;

const LOADED = ['base.dds', 'noise.dds', 'sub\\mask.dds', 'own.dds'];

function spawn(over: object = {}, loaded = LOADED) {
  const el = element(over);
  const opts = minimalSpawnOpts(THREE, { element: el });
  opts.pkg = { ...opts.pkg, resolveEngine: (p: string) => p };
  for (const file of loaded) {
    const texture = new THREE.Texture();
    texture.name = file;
    opts.preloadedTextures.set(file, texture);
  }
  const runtime = spawnElementRuntime(el.body, opts);
  let material: any;
  runtime.root.traverse((o: any) => { material ??= o.material; });
  if (!material) return { runtime, shader: null };
  const library = material.isShaderMaterial ? material
    : material.isSpriteMaterial ? THREE.ShaderLib.sprite : THREE.ShaderLib.basic;
  const shader = {
    uniforms: {} as any,
    vertexShader: library.vertexShader as string,
    fragmentShader: library.fragmentShader as string,
  };
  material.onBeforeCompile(shader, null);
  return { runtime, shader };
}

describe('sampleParam', () => {
  const at = (ms: number, ...keys: ReturnType<typeof key>[]) =>
    sampleParam({ default_value: 7, keys }, ms);

  it('uses the default value without keys', () => {
    expect(at(100)).toBe(7);
  });

  it('goes from key to key and holds the first and the last one', () => {
    const keys = [key(50, 1), key(150, 3), key(250, 0)];
    expect(at(0, ...keys)).toBe(1);
    expect(at(100, ...keys)).toBe(2);
    expect(at(150, ...keys)).toBe(3);
    expect(at(9000, ...keys)).toBe(0);
  });
});

describe('textures of elements with an HLSL shader', () => {
  it('takes the texture of the element from the shader', () => {
    expect(withShaderTexture(element({ tex_file: 'own.dds' })).tex_file).toBe('base.dds');
    expect(hlslTextureFiles(element())).toEqual(['noise.dds', 'noise.dds', 'sub\\mask.dds']);
  });

  it('leaves elements with other shaders alone', () => {
    const other = element({ tex_file: 'own.dds', hlsl_shader: disturb({ path: 'x\\other.hlsl' }) });
    expect(withShaderTexture(other)).toBe(other);
    expect(hlslTextureFiles(other)).toEqual([]);
  });
});

describe('elements with an HLSL shader', () => {
  const bodies = {
    sprite: {},
    particle: { body: minimalParticleElement().body, type_id: 120 },
  };

  it.each(Object.entries(bodies))('reads the texture of a %s through the shader', (_, over) => {
    const { shader } = spawn(over);
    expect(shader!.vertexShader).toContain('vOriginUv = uv;');
    expect(shader!.fragmentShader).toMatch(/readTexture\(v\w+, vOriginUv\)/);
    expect(shader!.fragmentShader).not.toContain('#include <map_fragment>');
    expect(shader!.uniforms.sBase.value.name).toBe('base.dds');
    expect(shader!.uniforms.sBase.value.wrapS).toBe(THREE.RepeatWrapping);
    expect(shader!.uniforms.sMask.value.name).toBe('sub\\mask.dds');
  });

  it('declares only the names it knows, with defaults for those not in the file', () => {
    const { shader } = spawn();
    expect(shader!.fragmentShader).not.toContain('evil');
    expect(shader!.uniforms.g_Disturb1Power.value).toBe(0.5);
  });

  it('animates its numbers', () => {
    const { runtime, shader } = spawn({ key_point_set: undefined });
    runtime.tick(0.25);
    expect(shader!.uniforms.uTime.value).toBeCloseTo(0.25);
    expect(shader!.uniforms.g_AlphaPower.value).toBeCloseTo(0.25);
  });

  it('stays without the shader when one of its textures is missing', () => {
    const { shader } = spawn({}, ['base.dds', 'noise.dds']);
    expect(shader!.fragmentShader).not.toContain('readTexture');
  });
});
