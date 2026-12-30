import type * as ThreeModule from 'three';
import { normalizePath } from '@shared/util/path';
import type { TextureLoader } from './texture-loader';

/** The game moves clouds by this part of their texture in a second, whatever the zone says. */
const CLOUD_SPEED = 0.003;
/** The first sky appears for this long. */
const FIRST_SECONDS = 1.8;

const vertexShader = /* glsl */ `
  #include <fog_pars_vertex>
  varying vec3 ray;
  void main() {
    // The game's Z is negated in the scene.
    ray = vec3(1.0, 1.0, -1.0) * (transpose(mat3(viewMatrix))
      * vec3(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1.0));
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>
  /** Of the old sky and the new one: clouds, then the front and back of what is around. */
  uniform sampler2D clouds[2];
  uniform sampler2D front[2];
  uniform sampler2D back[2];
  /** How much of the new sky is visible. */
  uniform float shown;
  uniform float drift;
  /** How much of the paper of the drawn map hides the sky. */
  uniform float paper;
  varying vec3 ray;

  /** A low dome over the camera: the top of a sphere with a radius of 50, 2.3 high and 15 wide. */
  vec2 dome(vec3 dir) {
    float drop = 47.686 * dir.y;
    float reach = sqrt(drop * drop + 226.0) - drop;
    return (dir.xz * reach / 15.035 + 1.0) * 4.0 + drift;
  }

  /** A cylinder; the horizon is in the middle of the textures, and each has two quarters of the circle. */
  vec4 around(sampler2D front, sampler2D back, float height) {
    vec2 side = ray.z < 0.0 ? -ray.xz : ray.xz;
    float quarter = atan(side.y, side.x) / PI_HALF;
    float up = clamp(height, 0.0, 1.0) * 0.45;
    vec2 at = quarter > 1.0 ? vec2(2.0 - quarter, 0.5 - up) : vec2(1.0 - quarter, 0.5 + up);
    vec4 color = ray.z < 0.0 ? texture2D(back, at) : texture2D(front, at);
    // The game cuts it off below the horizon, where the ground always hides that.
    color.a *= clamp(2.0 - 2.0 * height, 0.0, 1.0) * smoothstep(-0.27, 0.0, height);
    return color;
  }

  vec3 sky(sampler2D clouds, sampler2D front, sampler2D back) {
    vec3 color = fogColor;
    if (ray.y > 0.0) {
      vec4 cloud = texture2D(clouds, dome(normalize(ray)));
      color = mix(color, cloud.rgb, cloud.a);
    }
    vec4 far = around(front, back, ray.y / length(ray.xz) / 0.7854);
    return mix(color, far.rgb, far.a);
  }

  void main() {
    vec3 color = sky(clouds[1], front[1], back[1]);
    if (shown < 1.0) color = mix(sky(clouds[0], front[0], back[0]), color, shown);
    gl_FragColor = vec4(mix(color, fogColor, paper), 1.0);
  }
`;

/** The sky of the zone around the camera, behind everything. The next one appears over it once loaded. */
export class Sky {
  readonly mesh: ThreeModule.Mesh;
  private readonly uniforms: Record<string, ThreeModule.IUniform>;
  private textures: TextureLoader | null = null;
  /** Paths of the textures that are shown or loading. */
  private paths = '';
  private loading = false;
  private empty = true;
  /** Seconds in which the new sky appears. */
  private change = 0;
  private disposed = false;

  constructor(private readonly THREE: typeof ThreeModule, private readonly onLoad: () => void) {
    this.uniforms = {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      clouds: { value: [null, null] },
      front: { value: [null, null] },
      back: { value: [null, null] },
      shown: { value: 1 },
      drift: { value: 0 },
      paper: { value: 1 },
    };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      vertexShader, fragmentShader, uniforms: this.uniforms, fog: true, depthTest: false, depthWrite: false,
    }));
    this.mesh.frustumCulled = false;
  }

  get pending(): number {
    return Number(this.loading);
  }

  /** Textures can be loaded now. */
  start(textures: TextureLoader): void {
    this.textures = textures;
  }

  /** Whether something moves in the part that the camera sees: only clouds do, or a new sky. */
  active(camera: ThreeModule.PerspectiveCamera): boolean {
    const top = camera.rotation.x + this.THREE.MathUtils.degToRad(camera.fov / 2);
    const { clouds, shown } = this.uniforms;
    return this.mesh.visible && top > 0 && (clouds.value[1] !== null || shown.value < 1);
  }

  /** Called before each frame. */
  update(zone: { day: { sky_paths: string[] }; transition_ms: number } | null, paper: number, seconds: number): void {
    const { shown, drift } = this.uniforms;
    // The time since the last frame is long when nothing moved before.
    const step = Math.min(0.1, seconds);
    this.uniforms.paper.value = paper;
    this.mesh.visible = paper < 1;
    drift.value = (drift.value + CLOUD_SPEED * step) % 1;
    if (shown.value < 1) shown.value = Math.min(1, shown.value + step / this.change);
    if (!zone || !this.textures || !this.mesh.visible || this.loading || shown.value < 1) return;
    const paths = zone.day.sky_paths.map((path) => `textures/sky/${normalizePath(path)}`);
    if (paths.join() === this.paths) return;
    this.paths = paths.join();
    void this.load(this.textures, paths, zone.transition_ms / 1000);
  }

  /** The scene frees the mesh. */
  dispose(): void {
    this.disposed = true;
    for (const { value } of this.layers) for (const texture of value) texture?.dispose();
  }

  private get layers(): Array<ThreeModule.IUniform<Array<ThreeModule.Texture | null>>> {
    return [this.uniforms.clouds, this.uniforms.front, this.uniforms.back];
  }

  private async load(textures: TextureLoader, paths: string[], seconds: number): Promise<void> {
    this.loading = true;
    // Where a texture is missing, the color of the fog is seen, as in the game.
    const loaded = await Promise.all(paths.map((path) => this.loadTexture(textures, path)));
    this.loading = false;
    if (this.disposed) {
      loaded.forEach((texture) => texture?.dispose());
      return;
    }
    if (loaded[0]) loaded[0].wrapS = loaded[0].wrapT = this.THREE.RepeatWrapping;
    this.layers.forEach((layer, i) => {
      layer.value[0]?.dispose();
      layer.value = [layer.value[1], loaded[i] ?? null];
    });
    this.change = this.empty ? FIRST_SECONDS : Math.max(0.001, seconds);
    this.empty = false;
    this.uniforms.shown.value = 0;
    this.onLoad();
  }

  private async loadTexture(textures: TextureLoader, path: string): Promise<ThreeModule.Texture | null> {
    const { THREE } = this;
    try {
      const texture = await textures.load(path);
      if (!texture) return null;
      texture.colorSpace = THREE.NoColorSpace;
      texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
      // As in the game; it also hides the seams, where coordinates jump.
      texture.minFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;
      return texture;
    } catch (e) {
      console.warn('[maps] Sky texture failed:', path, e);
      return null;
    }
  }
}
