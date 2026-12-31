import type * as ThreeModule from 'three';
import { normalizePath } from '@shared/util/path';
import type { TextureLoader } from './texture-loader';

/** The game moves clouds by this part of their texture in a second, whatever the zone says. */
const CLOUD_SPEED = 0.003;
/** The first sky appears for this long, and no sky appears faster. */
const FIRST_SECONDS = 1.8;

/** Textures of the sky in a zone: clouds, then the front and back of what is around. */
export interface ZoneSky {
  day: string[];
  night: string[];
  transition_ms: number;
}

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
  /** Whether to have the sky of the night ready by day too. */
  night = false;
  private textures: TextureLoader | null = null;
  /** Textures of the old sky and of the new one, as they are named in the zone. */
  private names = ['', ''];
  private loading = false;
  /** The sky of the night is wanted, but its loading has to wait for the skies of the last zone. */
  private waiting = false;
  /** How much of the new sky has to be visible, and seconds in which it appears. */
  private goal = 1;
  private change = FIRST_SECONDS;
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
    return Number(this.loading || this.waiting);
  }

  /** Textures can be loaded now. */
  start(textures: TextureLoader): void {
    this.textures = textures;
  }

  /** Whether something moves in the part that the camera sees, only clouds or a new sky, or has to for the night. */
  active(camera: ThreeModule.PerspectiveCamera): boolean {
    const top = camera.rotation.x + this.THREE.MathUtils.degToRad(camera.fov / 2);
    const { clouds, shown } = this.uniforms;
    if (this.waiting) return true;
    return this.mesh.visible && top > 0 && (clouds.value.some(Boolean) || shown.value !== this.goal);
  }

  /** Called before each frame. `zone` is around the camera, `night` is from 0 by day to 1 at night. */
  update(zone: ZoneSky | null, night: number, paper: number, seconds: number): void {
    const { shown, drift } = this.uniforms;
    // The time since the last frame is long when nothing moved before.
    const step = Math.min(0.1, seconds);
    this.uniforms.paper.value = paper;
    this.mesh.visible = paper < 1;
    this.waiting = false;
    drift.value = (drift.value + CLOUD_SPEED * step) % 1;
    if (!this.mesh.visible) return;
    if (zone && this.textures && !this.loading) this.follow(zone, night, this.textures);
    const left = this.goal - shown.value;
    shown.value += Math.sign(left) * Math.min(Math.abs(left), step / this.change);
  }

  private follow(zone: ZoneSky, night: number, textures: TextureLoader): void {
    const { shown } = this.uniforms;
    const [day, dark] = [zone.day.join(), zone.night.join()];
    // As in the game, the sky of the night appears in the second half of the change.
    const share = Math.max(0, night * 2 - 1);
    const [old, current] = this.names;
    if (day !== dark && [day, dark].includes(old) && [day, dark].includes(current)) {
      this.goal = current === dark ? share : 1 - share;
      this.change = FIRST_SECONDS;
      return;
    }
    // Finish with the skies of the last zone, whichever is seen more.
    if (this.goal < 1 && shown.value < 0.5) {
      this.names.reverse();
      this.layers.forEach(({ value }) => value.reverse());
      shown.value = 1 - shown.value;
    }
    this.goal = 1;
    if (shown.value < 1) {
      this.waiting = this.night && current !== dark;
      return;
    }
    let next: string[] | null = null;
    if (current !== day && current !== dark) next = share < 0.5 ? zone.day : zone.night;
    else if (day !== dark) {
      if (current === day && (this.night || night > 0)) next = zone.night;
      if (current === dark && night < 1) next = zone.day;
    }
    if (next) void this.load(textures, next, zone.transition_ms / 1000);
  }

  /** The scene frees the mesh. */
  dispose(): void {
    this.disposed = true;
    for (const { value } of this.layers) for (const texture of value) texture?.dispose();
  }

  private get layers(): Array<ThreeModule.IUniform<Array<ThreeModule.Texture | null>>> {
    return [this.uniforms.clouds, this.uniforms.front, this.uniforms.back];
  }

  private async load(textures: TextureLoader, names: string[], seconds: number): Promise<void> {
    this.loading = true;
    // Where a texture is missing, the color of the fog is seen, as in the game.
    const loaded = await Promise.all(
      names.map((name) => this.loadTexture(textures, `textures/sky/${normalizePath(name)}`)),
    );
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
    this.change = this.names[1] ? Math.max(0.001, seconds) : FIRST_SECONDS;
    this.names = [this.names[1], names.join()];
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
