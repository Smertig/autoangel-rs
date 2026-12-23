import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { makeWarpSurface } from '../warp';
import { createElementTexture } from '../element-texture';
import { minimalParticleElement } from './_fixtures';

function warpMesh() {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial());
  makeWarpSurface(mesh, mesh.material, 'texture2D(map, vMapUv)', 'vec2(opacity)', THREE);
  const shader = { uniforms: {} as Record<string, { value: any }>, fragmentShader: 'void main() {\n}\n' };
  mesh.material.onBeforeCompile(shader as any, null as any);
  return { mesh, shader };
}

function fakeRenderer() {
  const copies: number[] = [];
  let unit = 3;
  const renderer = {
    getContext: () => ({ TEXTURE0: 0 }),
    state: { activeTexture: (next: number) => { unit = next; } },
    domElement: { width: 640, height: 480 },
    info: { render: { frame: 1 } },
    copyFramebufferToTexture: () => { expect(unit).toBe(0); copies.push(renderer.info.render.frame); },
  };
  return { renderer, copies };
}

describe('makeWarpSurface', () => {
  it('samples the scene copied once per frame, before the first warp element', () => {
    const { renderer, copies } = fakeRenderer();
    const a = warpMesh(), b = warpMesh();
    const draw = ({ mesh }: typeof a) => (mesh.onBeforeRender as any)(renderer);
    draw(a); draw(b);
    expect(copies).toEqual([1]);
    expect(a.shader.uniforms.uScene.value).toBeInstanceOf(THREE.FramebufferTexture);
    expect(b.shader.uniforms.uScene.value).toBe(a.shader.uniforms.uScene.value);
    renderer.info.render.frame = 2;
    draw(a);
    expect(copies).toEqual([1, 2]);
  });

  it('follows the size of the canvas', () => {
    const { renderer } = fakeRenderer();
    const { mesh, shader } = warpMesh();
    (mesh.onBeforeRender as any)(renderer);
    const old = shader.uniforms.uScene.value;
    let disposed = false;
    old.addEventListener('dispose', () => { disposed = true; });
    renderer.domElement.width = 800;
    (mesh.onBeforeRender as any)(renderer);
    expect(shader.uniforms.uScene.value.image.width).toBe(800);
    expect(disposed).toBe(true);
  });

  it('frees the copy with its last user', () => {
    const { renderer } = fakeRenderer();
    const a = warpMesh(), b = warpMesh();
    for (const { mesh } of [a, b]) (mesh.onBeforeRender as any)(renderer);
    let disposed = 0;
    a.shader.uniforms.uScene.value.addEventListener('dispose', () => { disposed++; });
    a.mesh.material.dispose();
    expect(disposed).toBe(0);
    b.mesh.material.dispose();
    expect(disposed).toBe(1);
  });

  it('is drawn after the rest of the scene', () => {
    expect(warpMesh().mesh.renderOrder).toBeGreaterThan(new THREE.Mesh().renderOrder);
  });
});

describe('createElementTexture for warp elements', () => {
  it('reads the texture as raw vectors and leaves the source alone', () => {
    const source = new THREE.Texture();
    source.colorSpace = THREE.SRGBColorSpace;
    const texture = createElementTexture(source, { ...minimalParticleElement(), warp: 1, tile_mode: 1 }, THREE);
    expect(texture.map.colorSpace).toBe(THREE.NoColorSpace);
    expect(texture.map.wrapS).toBe(THREE.RepeatWrapping);
    expect(source.colorSpace).toBe(THREE.SRGBColorSpace);
    texture.dispose();
  });
});
