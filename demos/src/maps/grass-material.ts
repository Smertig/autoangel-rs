import type * as ThreeModule from 'three';
import { GROUND_LIGHT_SHADER } from './terrain-material';
import { SWAY_FRAMES } from './wind';
import { withZoneFog } from './zone-fog';

/** Texels more transparent than this are holes, as in the game. */
const ALPHA_TEST = 84 / 255;

/** Even opaque grass is gone at this part of its sight range. */
export const VISIBLE_RANGE = Math.sqrt(1 - ALPHA_TEST);

const vertexShader = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>
  uniform float range;
  /** Where the wind has bent grass in the last frames. */
  uniform float sway[${SWAY_FRAMES}];
  /** How far a vertex follows the wind, by the square of its height in the model. */
  uniform float bend;
  /** Where the tuft stands. */
  attribute vec3 place;
  /** Cosine and sine of its angle, multiplied by its scale. */
  attribute vec2 turn;
  /** Index in the last frames of the wind. */
  attribute float delay;
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vOpacity;
  void main() {
    vUv = uv;
    // Models are in the game's coordinates, whose Z is negated here.
    vWorld = place + vec3(
      position.x * turn.x + position.z * turn.y,
      position.y * length(turn),
      position.x * turn.y - position.z * turn.x
    );
    vec3 away = vWorld - cameraPosition;
    vOpacity = max(0.0, 1.0 - dot(away, away) / (range * range));
    vWorld += vec3(1.0, -0.5, 0.0) * sway[int(delay)] * bend * position.y * position.y;
    vec4 mvPosition = viewMatrix * vec4(vWorld, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const fragmentShader = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>
  uniform sampler2D map;
  /** Center and radius of the ground drawn with textures. */
  uniform vec3 textured;
  /** Grows while the grass appears. */
  uniform float shown;
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vOpacity;
  ${GROUND_LIGHT_SHADER}
  void main() {
    vec4 color = texture2D(map, vUv);
    float drawn = smoothstep(0.7, 0.95, distance(vWorld.xz, textured.xy) / textured.z);
    if (color.a * vOpacity * shown * (1.0 - drawn) <= ${ALPHA_TEST.toFixed(4)}) discard;
    // The game's colors are already in the space of the screen.
    gl_FragColor = vec4(color.rgb * groundLight((vWorld.xz - square.xy) / square.z), 1.0);
    #include <fog_fragment>
  }
`;

export interface GrassUniforms {
  map: ThreeModule.IUniform<ThreeModule.Texture>;
  /** Opacity falls to zero at this distance, in meters. */
  range: ThreeModule.IUniform<number>;
  sway: ThreeModule.IUniform<Float32Array>;
  bend: ThreeModule.IUniform<number>;
  shown: ThreeModule.IUniform<number>;
}

/** `ground` are uniforms of the ground below, with its textures loaded. */
export function createGrassMaterial(
  THREE: typeof ThreeModule,
  own: GrassUniforms,
  ground: Record<string, ThreeModule.IUniform>,
): ThreeModule.ShaderMaterial {
  const { fogColor, fogNear, fogFar, zoneFog, lightMap, lightBorder, withNight, night, square, textured } = ground;
  return new THREE.ShaderMaterial({
    vertexShader: withZoneFog(vertexShader),
    fragmentShader: withZoneFog(fragmentShader),
    fog: true,
    side: THREE.DoubleSide,
    uniforms: {
      fogColor, fogNear, fogFar, zoneFog, lightMap, lightBorder, withNight, night, square, textured, ...own,
    },
  });
}
