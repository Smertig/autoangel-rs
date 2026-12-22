import type * as ThreeModule from 'three';
import { d3dBlendToThreeFactor } from '../../gfx/util/blendModes';

export type BlendingProps = Pick<
  ThreeModule.MeshBasicMaterialParameters,
  'blending' | 'blendSrc' | 'blendDst' | 'blendSrcAlpha' | 'blendDstAlpha' | 'blendEquation'
>;

/**
 * Build three.js material blending props from a D3D (src, dst) pair.
 *
 * The alpha channel gets factors of its own: they keep an opaque canvas opaque
 * and add coverage to a transparent one (the hover preview). With the color
 * ones an opaque canvas would turn translucent under an element, and the page
 * would show through.
 *
 * Unknown factors fall back to NormalBlending.
 */
export function decalBlendingProps(
  srcBlend: number,
  dstBlend: number,
  THREE: typeof ThreeModule,
): BlendingProps {
  // blendModes.ts is kept three-free for tests; factors come back as plain
  // numbers even though we know they're valid THREE.*Factor constants.
  const srcFactor = d3dBlendToThreeFactor(srcBlend, THREE) as ThreeModule.BlendingSrcFactor | null;
  const dstFactor = d3dBlendToThreeFactor(dstBlend, THREE) as ThreeModule.BlendingDstFactor | null;
  if (srcFactor === null || dstFactor === null) return { blending: THREE.NormalBlending };
  return {
    blending: THREE.CustomBlending,
    blendSrc: srcFactor,
    blendDst: dstFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    blendEquation: THREE.AddEquation,
  };
}
