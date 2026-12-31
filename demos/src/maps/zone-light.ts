import type * as ThreeModule from 'three';
import { withZoneFog } from './zone-fog';
import type { LightUniforms } from './zones';

type Shader = ThreeModule.WebGLProgramParametersWithUniforms;

/**
 * Light a textured material as the game does: by what is baked into vertex colors, of the day and of the
 * night, when the material has them, or by the zone of the map around the camera. Fog is that of the zone.
 */
export function lightByZone(shader: Shader, light: LightUniforms, /** The brightest light. */ limit: number): void {
  Object.assign(shader.uniforms, light);
  shader.vertexShader = withZoneFog(shader.vertexShader)
    .replace('#include <common>', `#include <common>
      #ifdef USE_COLOR
        attribute vec3 nightColor;
        uniform float night;
      #endif`)
    .replace('#include <color_vertex>', `#include <color_vertex>
      #ifdef USE_COLOR
        vColor.rgb = mix(vColor.rgb, nightColor, night);
      #endif`);
  shader.fragmentShader = withZoneFog(shader.fragmentShader)
    .replace('#include <common>', `#include <common>
      uniform vec3 ambient;
      uniform vec3 sunlight;
      uniform vec3 toSun;`)
    .replace('#include <color_fragment>', '')
    .replace('#include <opaque_fragment>', `
      #ifdef USE_MAP
        #ifdef USE_COLOR
          vec3 gameLight = vColor.rgb * 2.0;
        #else
          float facing = max(0.0, dot(normal, (viewMatrix * vec4(toSun, 0.0)).xyz));
          vec3 gameLight = min(vec3(${limit.toFixed(1)}), ambient + sunlight * facing);
        #endif
        // The game multiplies colors in the space of the screen.
        outgoingLight = sRGBTransferEOTF(vec4(sRGBTransferOETF(diffuseColor).rgb * gameLight, 1.0)).rgb;
      #endif
      #include <opaque_fragment>`);
}
