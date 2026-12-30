import type * as ThreeModule from 'three';
import { WASH_SHADER } from './wash-shader';
import { lightByZone } from './zone-light';
import type { LightUniforms } from './zones';

/** Colors that the drawn terrain uses; the theme changes them in place. */
export interface PaperUniforms {
  ink: ThreeModule.IUniform<ThreeModule.Color>;
  ramp: ThreeModule.IUniform<ThreeModule.Color[]>;
  pixelRatio: ThreeModule.IUniform<number>;
}

/**
 * Before a building gets its texture, draw it like the map around: on paper, with ink level
 * lines and hatching that gets denser in the shade.
 */
export function sketchBuildings(
  material: ThreeModule.MeshLambertMaterial,
  paper: PaperUniforms,
  /** How much of the texture is visible, from 0 to 1. */
  textured: ThreeModule.IUniform<number>,
  light: LightUniforms,
): void {
  material.onBeforeCompile = (shader) => {
    lightByZone(shader, light, 2);
    Object.assign(shader.uniforms, { ink: paper.ink, ramp: paper.ramp, pixelRatio: paper.pixelRatio, textured });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vPlace = transformed;
        #ifdef USE_INSTANCING
          vPlace += instanceMatrix[3].xyz; // Trees are only moved.
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vPlace;
        uniform vec3 ink;
        uniform vec3 ramp[6];
        uniform float pixelRatio;
        uniform float textured;
        ${WASH_SHADER}

        float stroke(float at, float spacing, float width) {
          float d = abs(fract(at / spacing - 0.5) - 0.5) * spacing;
          return 1.0 - smoothstep(width - 0.5, width + 0.5, d);
        }`)
      .replace('#include <alphatest_fragment>', `
        float wet = textured > 0.0 && textured < 1.0 ? wash(vPlace, textured) : textured;
        #ifdef USE_MAP
          // Paper between leaves goes grain by grain.
          float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (diffuseColor.a < 0.5 && grain < wet) discard;
        #endif`)
      .replace('#include <opaque_fragment>', `
        if (wet < 1.0) {
          vec3 light = getHemisphereLightIrradiance(hemisphereLights[0], normal)
            + directionalLights[0].color * max(0.0, dot(normal, directionalLights[0].direction));
          // The light is set for textures, white paper would be all overexposed.
          float tone = smoothstep(0.35, 1.3, dot(light, vec3(RECIPROCAL_PI / 3.0)));
          vec2 page = gl_FragCoord.xy / pixelRatio;
          float hatch = max(
            stroke(page.x + page.y, 7.0, 0.7) * (1.0 - smoothstep(0.3, 0.6, tone)),
            stroke(page.x - page.y, 7.0, 0.7) * (1.0 - smoothstep(0.1, 0.3, tone))
          );
          float edge = 1.0 - smoothstep(0.08, 0.22, abs(dot(normal, normalize(vViewPosition))));
          // A line every two meters, gone where they would merge.
          float perPixel = max(fwidth(vPlace.y), 1e-5) * pixelRatio;
          float level = abs(fract(vPlace.y / 2.0 - 0.5) - 0.5) * 2.0 / perPixel;
          float line = (1.0 - smoothstep(0.4, 1.2, level)) * (1.0 - smoothstep(0.1, 0.4, perPixel));
          vec3 sketch = mix(mix(ramp[1], ramp[4], tone), ink, max(max(hatch * 0.5, line * 0.45), edge * 0.7));
          outgoingLight = mix(sketch, outgoingLight, wet);
        }
        #include <opaque_fragment>`);
  };
}
