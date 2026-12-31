import type * as ThreeModule from 'three';
import type { Fades } from './fades';
import { PALETTES, type Theme } from './relief';
import type { TextureLoader } from './texture-loader';
import { WASH_SHADER } from './wash-shader';
import type { WaterRect } from './water-rects';
import { withZoneFog } from './zone-fog';
import type { LightUniforms } from './zones';

const RIPPLES = 'textures/water/waternormal/water_normal00.dds';

const vertexShader = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>
  varying vec3 vWorld;
  void main() {
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const fragmentShader = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>
  uniform vec3 water;
  uniform vec3 ink;
  uniform vec2 contours;
  uniform vec3 ambient;
  uniform vec3 sunlight;
  uniform vec3 toSun;
  uniform vec3 haze;
  uniform float pixelRatio;
  uniform vec3 textured;
  uniform sampler2D ripples;
  /** How much of the ripples is visible while they fade in. */
  uniform float shown;
  varying vec3 vWorld;
  ${WASH_SHADER}

  /** Short waved strokes in rows, as engravers draw water. */
  float strokes(float spacing) {
    float sway = sin(vWorld.x / spacing * 1.7) * 0.12;
    float q = vWorld.z / spacing + sway;
    float row = floor(q + 0.5);
    float w = max(fwidth(q), 1e-6);
    float half_width = 0.45 * pixelRatio;
    float line = 1.0 - smoothstep(max(0.0, half_width - 0.5), half_width + 0.5, abs(q - row) / w);
    float gaps = washNoise(vec3(vWorld.x / spacing / 2.5, row * 5.7, spacing));
    return line * smoothstep(0.5, 0.6, gaps) * (1.0 - smoothstep(0.12, 0.3, w));
  }

  void main() {
    float line = max(strokes(12.0), strokes(60.0));
    gl_FragColor = vec4(mix(water, ink, line * contours.y * 1.4), mix(0.72, 0.9, line));
    #include <colorspace_fragment>

    float wet = shown > 0.0 && shown < 1.0 ? wash(vWorld, shown) : shown;
    wet *= 1.0 - smoothstep(0.7, 0.95, distance(vWorld.xz, textured.xy) / textured.z);
    if (wet > 0.0) {
      // Two layers of the game's size; the second axis of the texture looks up.
      vec3 normal = normalize(
        texture2D(ripples, vWorld.xz / 4.0).rgb + texture2D(ripples, vWorld.xz / 16.0 + 0.05).rgb - 1.0
      );
      vec3 eye = normalize(cameraPosition - vWorld);
      float mirror = pow(1.0 - abs(dot(eye, normal)), 5.0);
      float glint = pow(max(dot(reflect(-eye, normal), toSun), 0.0), 90.0);
      vec3 body = vec3(0.145, 0.31, 0.333) * (ambient + sunlight * max(0.0, toSun.y));
      vec3 color = mix(body, haze, mirror) + sunlight * glint * 0.5;
      gl_FragColor = mix(gl_FragColor, vec4(color, mix(0.7, 1.0, mirror)), wet);
    }
    #include <fog_fragment>
  }
`;

/** Seas, lakes and rivers: drawn with ink until the texture of ripples arrives. */
export class Water {
  /** Drawn right after the backdrop of the map, by whose depth it is hidden. */
  readonly backdrop: ThreeModule.Mesh;
  /** Marks where only the backdrop is seen, for `surface` not to color it again. */
  readonly mask: ThreeModule.Mesh;
  /**
   * Drawn after everything detailed. It covers the whole map too, because the bottom of a
   * detailed block may be seen through water far from the block.
   */
  readonly surface: ThreeModule.Mesh;
  private readonly uniforms: Record<string, ThreeModule.IUniform>;
  private empty = true;
  private loading = false;
  private disposed = false;

  constructor(
    private readonly THREE: typeof ThreeModule,
    /** The material of the terrain, to share its uniforms. */
    terrain: ThreeModule.ShaderMaterial,
    light: LightUniforms,
    private readonly fades: Fades,
  ) {
    const { ink, contours, pixelRatio, textured } = terrain.uniforms;
    this.uniforms = {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      ...light,
      ink, contours, pixelRatio, textured,
      water: { value: new THREE.Color() },
      ripples: { value: null },
      shown: { value: 0 },
    };

    const geometry = this.createGeometry([]);
    this.backdrop = new THREE.Mesh(geometry, this.createMaterial({}));
    this.surface = new THREE.Mesh(geometry, this.createMaterial({
      stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 0,
    }));

    this.mask = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      // As far as the depth is after clearing.
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 1.0, 1.0); }',
      fragmentShader: 'void main() {}',
      colorWrite: false,
      depthWrite: false,
      stencilWrite: true,
      stencilRef: 1,
      stencilZPass: THREE.ReplaceStencilOp,
    }));
    for (const mesh of [this.backdrop, this.mask, this.surface]) mesh.frustumCulled = false;
  }

  get pending(): number {
    return Number(this.loading);
  }

  /** Nothing is drawn until this is called. */
  show(rects: WaterRect[]): void {
    this.backdrop.geometry.dispose();
    this.backdrop.geometry = this.surface.geometry = this.createGeometry(rects);
    this.empty = rects.length === 0;
  }

  setTheme(theme: Theme): void {
    this.uniforms.water.value.set(PALETTES[theme].water);
  }

  async loadTexture(textures: TextureLoader): Promise<void> {
    if (this.empty) return;
    this.loading = true;
    try {
      const texture = await textures.load(RIPPLES);
      if (!texture) return;
      if (this.disposed) {
        texture.dispose();
        return;
      }
      texture.colorSpace = this.THREE.NoColorSpace;
      this.uniforms.ripples.value = texture;
      this.fades.start(this.uniforms.shown);
    } catch (e) {
      console.warn('[maps] Water texture failed:', e);
    } finally {
      this.loading = false;
    }
  }

  /** Free the texture; the scene frees the meshes. */
  dispose(): void {
    this.disposed = true;
    this.uniforms.ripples.value?.dispose();
  }

  private createGeometry(rects: WaterRect[]): ThreeModule.BufferGeometry {
    const positions = rects.flatMap(({ left, top, right, bottom, height: y }) => [
      left, y, top, left, y, bottom, right, y, top, right, y, bottom,
    ]);
    const geometry = new this.THREE.BufferGeometry();
    geometry.setAttribute('position', new this.THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(rects.flatMap((_, i) => [0, 1, 2, 2, 1, 3].map((k) => i * 4 + k)));
    return geometry;
  }

  private createMaterial(stencil: ThreeModule.ShaderMaterialParameters): ThreeModule.ShaderMaterial {
    const { THREE, uniforms } = this;
    return new THREE.ShaderMaterial({
      vertexShader: withZoneFog(vertexShader),
      fragmentShader: withZoneFog(fragmentShader),
      uniforms,
      fog: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      // Transparent, but in the order of opaque meshes.
      blending: THREE.CustomBlending,
      blendSrcAlpha: THREE.OneFactor,
      ...stencil,
    });
  }
}
