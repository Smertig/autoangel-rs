import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { applyArmorReflect, isReflectMaskTexture } from '../mesh';

describe('isReflectMaskTexture', () => {
  it('matches r_ file titles regardless of directory and case', () => {
    expect(isReflectMaskTexture('r_镰刀100级.dds')).toBe(true);
    expect(isReflectMaskTexture('textures\\R_Sword.DDS')).toBe(true);
    expect(isReflectMaskTexture('models/x/textures/r_a.dds')).toBe(true);
  });

  it('leaves rw_ and other textures alone', () => {
    expect(isReflectMaskTexture('rw_fashion.dds')).toBe(false);
    expect(isReflectMaskTexture('hair_r_01.dds')).toBe(false);
    expect(isReflectMaskTexture('r_dir\\hair.dds')).toBe(false);
  });
});

describe('applyArmorReflect', () => {
  function compile(mat: THREE.MeshStandardMaterial) {
    const shader = {
      uniforms: {} as Record<string, THREE.IUniform>,
      vertexShader: '',
      fragmentShader: 'void main() {\n#include <map_fragment>\n#include <normal_fragment_maps>\n#include <lights_physical_fragment>\n}',
    };
    mat.onBeforeCompile(shader as any, null as any);
    return shader;
  }

  it('adds the reflection scaled by texture alpha before lighting', () => {
    const mat = new THREE.MeshStandardMaterial();
    const reflect = new THREE.Texture();
    applyArmorReflect(mat, reflect);
    const { uniforms, fragmentShader } = compile(mat);
    expect(uniforms.reflectMap.value).toBe(reflect);
    const base = fragmentShader.indexOf('vec3 reflectBase = diffuseColor.rgb;');
    const map = fragmentShader.indexOf('#include <map_fragment>');
    const add = fragmentShader.indexOf('diffuseColor.rgb += reflectBase * sampledDiffuseColor.a');
    const lights = fragmentShader.indexOf('#include <lights_physical_fragment>');
    expect(base).toBeGreaterThanOrEqual(0);
    expect(base).toBeLessThan(map);
    expect(add).toBeGreaterThan(fragmentShader.indexOf('#include <normal_fragment_maps>'));
    expect(add).toBeLessThan(lights);
    expect(fragmentShader).toContain('normal.xy * vec2(0.5, -0.5) + 0.5');
  });

  it('disposes the reflection map with the material', () => {
    const mat = new THREE.MeshStandardMaterial();
    const reflect = new THREE.Texture();
    let disposed = false;
    reflect.addEventListener('dispose', () => { disposed = true; });
    applyArmorReflect(mat, reflect);
    mat.dispose();
    expect(disposed).toBe(true);
  });
});
