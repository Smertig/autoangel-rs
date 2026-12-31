import type * as ThreeModule from 'three';
import { WASH_SHADER } from './wash-shader';
import { PALETTES, RAMP_STOPS, type Theme } from './relief';
import { withZoneFog } from './zone-fog';
import type { LightUniforms } from './zones';

/** Layers of a square: with masks and light they take all 16 textures a shader may use. */
export const MAX_LAYERS = 12;

/** GLSL of the baked light on a square of the ground. */
export const GROUND_LIGHT_SHADER = `
  uniform sampler2D lightMap;
  /** Whether the light of the night is there too, below that of the day. */
  uniform bool withNight;
  /** From 0 by day to 1 at night. */
  uniform float night;
  /** Left and top sides of the square that masks and light cover, and its size. */
  uniform vec3 square;
  /** Pixels on each side of the light that belong to neighboring squares. */
  uniform float lightBorder;
  vec3 groundLight(vec2 area) {
    float width = float(textureSize(lightMap, 0).x);
    area = mix(vec2(lightBorder), vec2(width - lightBorder), area) / width;
    if (!withNight) return texture2D(lightMap, area).rgb * 2.0;
    // Half a texel keeps them from mixing at the border.
    float margin = 0.5 / width;
    vec2 day = vec2(area.x, clamp(area.y, margin, 1.0 - margin) * 0.5);
    return mix(texture2D(lightMap, day), texture2D(lightMap, day + vec2(0.0, 0.5)), night).rgb * 2.0;
  }
`;

/** Blend the layers bottom up. Samplers in arrays can only be indexed by constants. */
export function groundLayerCode(projections: number[]): string {
  const planes = ['vec2(-vWorld.z, vWorld.y)', 'vec2(vWorld.x, -vWorld.z)', 'vec2(vWorld.x, vWorld.y)'];
  // How much of each plane the side of the ground faces, as in the game.
  const facing = `vec3 facing = pow(abs(normal), vec3(10.0));
    facing /= facing.x + facing.y + facing.z;`;
  const layers = projections.map((projection, i) => {
    const [x, y, z] = planes.map((plane) => `texture2D(layerMaps[${i}], ${plane} * layerScales[${i}]).rgb`);
    const color = [x, y, z][projection] ?? `(${x} * facing.x + ${y} * facing.y + ${z} * facing.z)`;
    if (i === 0) return `vec3 ground = ${color};`;
    const mask = `texture2D(masks[${(i - 1) >> 2}], area).${'rgba'[(i - 1) % 4]}`;
    return `ground = mix(ground, ${color}, ${mask});`;
  });
  return [facing, ...layers].join('\n    ');
}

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
  uniform vec3 textured;
  #ifdef LAYERS
    uniform sampler2D layerMaps[LAYERS];
    uniform vec2 layerScales[LAYERS];
    #if MASKS > 0
      uniform sampler2D masks[MASKS];
    #endif
    /** How much of the textures is visible while they fade in. */
    uniform float shown;
    ${WASH_SHADER}
    ${GROUND_LIGHT_SHADER}
  #endif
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
    #ifdef LAYERS
      // The game's colors are already in the space of the screen.
      vec2 area = (vWorld.xz - square.xy) / square.z;
      // ground layers
      ground *= groundLight(area);
      float wet = shown > 0.0 && shown < 1.0 ? wash(vWorld, shown) : shown;
      // The drawn map shows through where detailed ground ends.
      float away = distance(vWorld.xz, textured.xy) / textured.z;
      float drawn = smoothstep(0.7, 0.95, away);
      vec3 near = mix(gl_FragColor.rgb, ground, wet);
      gl_FragColor.rgb = mix(near, gl_FragColor.rgb, drawn);
    #endif
    #include <fog_fragment>
  }
`;

export function createTerrainMaterial(
  THREE: typeof ThreeModule,
  sun: ThreeModule.Vector3,
  pixelRatio: number,
  zoneFog: LightUniforms['zoneFog'],
): ThreeModule.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: withZoneFog(vertexShader),
    fragmentShader: withZoneFog(fragmentShader),
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      zoneFog,
      ramp: { value: [] },
      stops: { value: RAMP_STOPS },
      heightRange: { value: new THREE.Vector2(0, 1) },
      ink: { value: new THREE.Color() },
      contours: { value: new THREE.Vector2() },
      sun: { value: sun },
      pixelRatio: { value: pixelRatio },
      /** Center and radius of the ground drawn with textures. */
      textured: { value: new THREE.Vector3(0, 0, 1) },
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
