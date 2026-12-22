import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { decalBlendingProps } from '../blend';

describe('decalBlendingProps', () => {
  it.each([
    [5, 2, THREE.SrcAlphaFactor, THREE.OneFactor],
    [5, 6, THREE.SrcAlphaFactor, THREE.OneMinusSrcAlphaFactor],
    [2, 2, THREE.OneFactor, THREE.OneFactor],
    [1, 6, THREE.ZeroFactor, THREE.OneMinusSrcAlphaFactor],
  ])('maps D3D pair %i/%i and keeps an opaque canvas opaque', (src, dst, blendSrc, blendDst) => {
    expect(decalBlendingProps(src, dst, THREE)).toMatchObject({
      blending: THREE.CustomBlending,
      blendSrc,
      blendDst,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
  });

  it('falls back to normal blending for unknown factors', () => {
    expect(decalBlendingProps(99, 6, THREE)).toEqual({ blending: THREE.NormalBlending });
  });
});
