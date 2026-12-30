/**
 * GLSL of the way textures replace the drawing: their colors soak through the paper like
 * watercolor, a little earlier in some places than in others.
 */
export const WASH_SHADER = `
  float washHash(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }

  float washNoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec2 e = vec2(0.0, 1.0);
    return mix(
      mix(mix(washHash(i), washHash(i + e.yxx), f.x), mix(washHash(i + e.xyx), washHash(i + e.yyx), f.x), f.y),
      mix(mix(washHash(i + e.xxy), washHash(i + e.yxy), f.x), mix(washHash(i + e.xyy), washHash(i + 1.0), f.x), f.y),
      f.z
    );
  }

  /** How much of the color has come through at a place, from 0 to 1. */
  float wash(vec3 place, float progress) {
    float late = washNoise(place / 24.0) * 0.7 + washNoise(place / 7.0) * 0.3;
    // Slow enough for the drawing and the texture to be seen together.
    return smoothstep(0.0, 1.0, progress * 2.0 - late);
  }
`;
