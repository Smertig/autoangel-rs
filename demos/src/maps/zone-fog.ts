/** What `ZoneLook.composite_fog` adds to the plain fog, for `zoneFog` of the shaders. */
const FRAGMENT = /* glsl */ `
#ifdef USE_FOG
  float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
  vec3 airColor = fogColor;
  if (zoneFog[0].w > 0.0) {
    vec4 densities = zoneFog[1];
    vec4 opacities = zoneFog[2];
    float away = length(vFromEye);
    float steep = -vFromEye.y / away;
    float down = pow(clamp(steep * 0.5 + 0.5, 0.0, 1.0), densities.w);
    float density = mix(densities.x, densities.y, down) * pow(1.5 - abs(steep), densities.z);
    float reach = clamp((away - fogNear) / (fogFar - fogNear), 0.0, 1.0);
    float opacity = clamp((1.0 - exp(-reach * density)) * mix(opacities.x, opacities.y, down), 0.0, 1.0);
    float low = (opacities.z - cameraPosition.y - vFromEye.y) * opacities.w;
    opacity += max(0.0, 1.0 - exp(-low * away / 1000.0)) * abs(steep) * 2.0;
    fogFactor = mix(fogFactor, min(1.0, opacity), zoneFog[0].w);
    airColor = mix(fogColor, zoneFog[0].rgb, down * zoneFog[0].w);
  }
  gl_FragColor.rgb = mix(gl_FragColor.rgb, airColor, fogFactor);
#endif
`;

const CHUNKS: Record<string, string> = {
  fog_pars_vertex: `#include <fog_pars_vertex>
    varying vec3 vFromEye;`,
  fog_vertex: `#include <fog_vertex>
    vFromEye = transpose(mat3(viewMatrix)) * mvPosition.xyz;`,
  fog_pars_fragment: `#include <fog_pars_fragment>
    varying vec3 vFromEye;
    /**
     * The color when looking down, and how much of this fog there is instead of the plain one; density up
     * and down, powers of the horizon and of looking down; opacity up and down, the height where fog that
     * lies low starts, and its density by meter.
     */
    uniform vec4 zoneFog[3];`,
  fog_fragment: FRAGMENT,
};

/** Make a shader with the fog of three.js draw that of the zone, given its uniform `zoneFog`. */
export function withZoneFog(shader: string): string {
  return shader.replace(/#include <(fog_\w+)>/g, (include, name: string) => CHUNKS[name] ?? include);
}
