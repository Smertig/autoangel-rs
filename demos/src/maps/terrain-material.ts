import type * as ThreeModule from 'three';
import { PALETTES, RAMP_STOPS, type Theme } from './relief';

const vertexShader = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>
  varying vec3 vWorld;
  varying vec3 vNormalWorld;
  void main() {
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    vNormalWorld = normal;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const fragmentShader = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>
  uniform vec3 ramp[6];
  uniform float stops[6];
  uniform vec2 heightRange;
  uniform vec3 ink;
  uniform vec2 contours;
  uniform vec3 sun;
  uniform float pixelRatio;
  varying vec3 vWorld;
  varying vec3 vNormalWorld;

  float contour(float interval, float width) {
    float q = vWorld.y / interval;
    float w = max(fwidth(q), 1e-6);
    float distance = abs(fract(q + 0.5) - 0.5) / w;
    float half_width = width * pixelRatio * 0.5;
    float line = 1.0 - smoothstep(max(0.0, half_width - 0.5), half_width + 0.5, distance);
    // Fade out where lines would merge, and on level ground that would be flooded.
    return line * (1.0 - smoothstep(0.16, 0.42, w)) * smoothstep(0.001, 0.012, w * interval);
  }

  void main() {
    float t = clamp((vWorld.y - heightRange.x) / (heightRange.y - heightRange.x), 0.0, 1.0);
    vec3 color = ramp[0];
    for (int i = 1; i < 6; i++) {
      color = mix(color, ramp[i], clamp((t - stops[i - 1]) / (stops[i] - stops[i - 1]), 0.0, 1.0));
    }
    vec3 normal = normalize(vNormalWorld);
    color *= vec3(0.53, 0.60, 0.67) + max(dot(normal, sun), 0.0) * vec3(0.72, 0.64, 0.50);
    color *= mix(0.78, 1.0, smoothstep(0.2, 0.8, normal.y));
    float line = max(contour(10.0, 0.85) * contours.x, contour(50.0, 1.35) * contours.y);
    gl_FragColor = vec4(mix(color, ink, line), 1.0);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

export function createTerrainMaterial(
  THREE: typeof ThreeModule,
  heightRange: [number, number],
  sun: ThreeModule.Vector3,
  pixelRatio: number,
): ThreeModule.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      ramp: { value: [] },
      stops: { value: RAMP_STOPS },
      heightRange: { value: new THREE.Vector2(...heightRange) },
      ink: { value: new THREE.Color() },
      contours: { value: new THREE.Vector2() },
      sun: { value: sun },
      pixelRatio: { value: pixelRatio },
    },
  });
}

export function setTerrainTheme(
  THREE: typeof ThreeModule,
  material: ThreeModule.ShaderMaterial,
  theme: Theme,
): void {
  const { ramp, ink, contours } = PALETTES[theme];
  material.uniforms.ramp.value = ramp.map((color) => new THREE.Color(color));
  material.uniforms.ink.value.set(ink);
  material.uniforms.contours.value.set(...contours);
}
