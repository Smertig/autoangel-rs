import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { sampleShaderConst, shaderTextureFile } from '../pixel-shader';
import { spawnElementRuntime } from '../registry';
import { minimalParticleElement, minimalSpawnOpts } from './_fixtures';

type Vec4 = [number, number, number, number];
const v = (x: number): Vec4 => [x, 0, 0, 0];
const target = (interval: number, x: number) => ({ interval, value: v(x) });
const threshold = (loop_count: number, ...targets: ReturnType<typeof target>[]) =>
  ({ index: 0, init_value: v(0.1), loop_count, targets });

describe('sampleShaderConst', () => {
  const at = (c: ReturnType<typeof threshold>, ms: number) => sampleShaderConst(c, ms)[0];

  it('keeps the initial value without targets', () => {
    expect(at(threshold(1), 500)).toBe(0.1);
  });

  it('goes from target to target and stays at the last one', () => {
    const c = threshold(1, target(100, 0.3), target(200, 1));
    expect(at(c, 0)).toBeCloseTo(0.1);
    expect(at(c, 50)).toBeCloseTo(0.2);
    expect(at(c, 100)).toBeCloseTo(0.3);
    expect(at(c, 200)).toBeCloseTo(0.65);
    expect(at(c, 5000)).toBe(1);
  });

  it('starts over until the loops run out', () => {
    expect(at(threshold(2, target(100, 0.3)), 150)).toBeCloseTo(0.2);
    expect(at(threshold(2, target(100, 0.3)), 250)).toBeCloseTo(0.3);
    expect(at(threshold(-1, target(100, 0.3)), 1050)).toBeCloseTo(0.2);
  });

  it('holds the previous value for a negative interval', () => {
    const c = threshold(1, target(-100, 0.5), target(100, 1));
    expect(at(c, 99)).toBe(0.1);
    expect(at(c, 150)).toBeCloseTo(0.75);
  });

  it('grows endlessly for a zero interval, counting from the very start', () => {
    const c = threshold(1, target(500, 0.5), target(0, 0.2));
    expect(at(c, 2000)).toBeCloseTo(0.5 + 0.2 * 2);
  });
});

const dissolve = (over: object = {}) => ({
  path: '溶解.sdr', texture: 'noise.dds', consts: [threshold(1, target(1000, 1.1))], ...over,
});

function spawn(pixel_shader: unknown, elementOver: object = {}, opts: object = {}) {
  const element = {
    ...minimalParticleElement(), type_id: 100, name: 'd', body: { kind: 'decal', width: 1, height: 1 },
    pixel_shader, ...elementOver,
  } as any;
  const base = minimalSpawnOpts(THREE, { element, ...opts });
  const tex = () => Object.assign(new THREE.Texture(), { colorSpace: THREE.SRGBColorSpace });
  base.preloadedTextures.set('gfx/textures/test.dds', tex());
  const noise = tex();
  const resolve = base.pkg.resolveEngine;
  base.preloadedTextures.set('gfx/textures/noise.dds', noise);
  base.pkg = { ...base.pkg, resolveEngine: (p: string, x: any) => (p === 'noise.dds' ? 'gfx/textures/noise.dds' : resolve(p, x)) };
  const runtime = spawnElementRuntime(element.body, base);
  let material: any;
  runtime.root.traverse((o: any) => { material ??= o.material; });
  const shader = { uniforms: {} as any, vertexShader: '', fragmentShader: 'void main() {\n}\n' };
  material.onBeforeCompile(shader, null);
  return { runtime, material, shader, noise };
}

const keypoint = (time_span: number) => ({
  time_span, interpolate_mode: 0, color: 0xffffffff, scale: 1, position: [0, 0, 0],
  rad_2d: 0, direction: [0, 0, 0, 1], controllers: [],
});

describe('elements with a pixel shader', () => {
  it('reads the shader texture as repeating raw data and frees only its own copy', () => {
    const { runtime, shader, noise } = spawn(dissolve());
    const mask = shader.uniforms.uShaderTex.value;
    expect(mask.colorSpace).toBe(THREE.NoColorSpace);
    expect(mask.wrapS).toBe(THREE.RepeatWrapping);
    let freed = 0;
    mask.addEventListener('dispose', () => { freed++; });
    noise.addEventListener('dispose', () => { freed += 100; });
    runtime.dispose();
    expect(freed).toBe(1);
  });

  it('animates the constants, starting over with the keypoints', () => {
    const { runtime, shader } = spawn(dissolve(), {
      repeat_count: 2, repeat_delay: 0,
      key_point_set: { start_time: 0, keypoints: [keypoint(400)] },
    });
    const threshold = () => shader.uniforms.uConst.value[0].x;
    expect(threshold()).toBeCloseTo(0.1);
    runtime.tick(0.3);
    expect(threshold()).toBeCloseTo(0.4);
    runtime.tick(0.2);
    expect(threshold()).toBeCloseTo(0.2);
  });

  it('keeps the initial constants on a trail cloned onto a particle', () => {
    const { runtime, shader } = spawn(dissolve(), {}, { particle: { rgb: [1, 1, 1], scale: 1 } });
    runtime.tick(0.5);
    expect(shader.uniforms.uConst.value[0].x).toBeCloseTo(0.1);
  });

  it('gives every shader a program of its own', () => {
    const keys = [undefined, dissolve(), dissolve({ path: '溶解边缘半透.sdr' })]
      .map((shader) => spawn(shader).material.customProgramCacheKey());
    expect(new Set(keys).size).toBe(3);
  });

  it('keeps the depth shift of screen-facing decals', () => {
    const { shader } = spawn(dissolve(), {
      type_id: 101, body: { kind: 'decal', width: 1, height: 1, z_offset: 1 },
    });
    expect(shader.uniforms).toHaveProperty('uZOffset');
    expect(shader.uniforms).toHaveProperty('uShaderTex');
  });

  it('draws the element as usual with an unknown shader', () => {
    expect(spawn(dissolve({ path: '流动_面片.sdr' })).shader.uniforms).toEqual({});
  });

  it('draws the element as usual without the shader texture', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(spawn(dissolve({ texture: 'missing.dds' })).shader.uniforms).toEqual({});
  });
});

describe('flowing elements', () => {
  it('read the shader texture where their own one tells, moved over time', () => {
    const { runtime, material, shader } = spawn({
      path: '流动.sdr', texture: 'noise.dds',
      consts: [
        { index: 0, init_value: [1, 1, 1, 0], loop_count: -1, targets: [{ interval: 3000, value: [0, 0, 0, 0] }] },
        { index: 1, init_value: [1, 0, 0, 0], loop_count: 1, targets: [] },
      ],
    });
    runtime.tick(4.5);
    expect(shader.uniforms.uConst.value[0].toArray()).toEqual([0.5, 0.5, 0.5, 0]);
    expect(shader.uniforms.uConst.value[1].x).toBe(1);
    // Coordinates must not be decoded as colors, not even before filtering.
    const own = shader.uniforms.uOwnTex.value;
    expect(own.colorSpace).toBe(THREE.NoColorSpace);
    expect(own.source).toBe(material.map.source);
    let freed = false;
    own.addEventListener('dispose', () => { freed = true; });
    runtime.dispose();
    expect(freed).toBe(true);
  });
});

describe('shaderTextureFile', () => {
  const file = (over: object) =>
    shaderTextureFile({ ...minimalParticleElement(), pixel_shader: dissolve(), ...over });

  it('names the texture only for shaders that are drawn', () => {
    expect(file({})).toBe('noise.dds');
    expect(file({ pixel_shader: undefined })).toBeUndefined();
    expect(file({ pixel_shader: dissolve({ path: '' }) })).toBeUndefined();
    expect(file({ warp: 1 })).toBeUndefined();
    expect(file({ body: { kind: 'container', gfx_path: 'x.gfx' } })).toBeUndefined();
  });
});
