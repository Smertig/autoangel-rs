import type * as ThreeModule from 'three';
import { sketchBuildings, type PaperUniforms } from './building-sketch';

/** Texels more transparent than this are holes, as in the game. */
const ALPHA_TEST = 84 / 255;

/** Draw leaves and fronds of trees in the same way as buildings, but only where the texture has them. */
export function sketchCrowns(
  material: ThreeModule.MeshLambertMaterial,
  paper: PaperUniforms,
  textured: ThreeModule.IUniform<number>,
): void {
  sketchBuildings(material, paper, textured);
  // Without the texture leaves would be rectangles.
  material.visible = false;
  const sketch = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    sketch.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 corner;')
      // Leaves always face the camera. Trees are never turned, so this is in their own space.
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed += corner.x * vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])
          + corner.y * vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        #ifdef USE_MAP
          if (diffuseColor.a < ${ALPHA_TEST.toFixed(3)}) discard;
          diffuseColor.a = 1.0;
        #endif`)
      // The normals describe the light on the whole crown and are the same on both sides.
      .replace('#include <normal_fragment_begin>', `
        vec3 normal = normalize(vNormal);
        vec3 nonPerturbedNormal = normal;`);
  };
}
