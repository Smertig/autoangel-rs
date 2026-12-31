import type * as ThreeModule from 'three';
import type { Fades } from './fades';
import { RefCache } from './ref-cache';
import { groundLayerCode, MAX_LAYERS } from './terrain-material';
import type { TextureLoader } from './texture-loader';
import type { GroundData } from './worker-protocol';

export interface GroundOptions {
  /** Drawn until the textures arrive; the materials of squares share its uniforms. */
  base: ThreeModule.ShaderMaterial;
  /** Side of a square in blocks, and sizes of a block and of the map in meters. */
  groundBlocks: number;
  blockSize: number;
  width: number;
  length: number;
  fades: Fades;
  /** 0 by day, 1 at night. */
  night: ThreeModule.IUniform<number>;
  load: (row: number, col: number) => Promise<GroundData>;
  /** Light of the day with that of the night below; null when there is no light of the night. */
  loadLights: (row: number, col: number) => Promise<GroundData['light']>;
  /** Textures of a square have loaded or failed. */
  onLoad: () => void;
}

interface Square {
  material: ThreeModule.ShaderMaterial;
  /** Textures of this square only. */
  own: ThreeModule.Texture[];
  /** Paths of tiling textures, shared with other squares. */
  shared: string[];
}

/** Materials of terrain blocks: ground textures blended by masks, by squares of blocks. */
export class GroundMaterials {
  /** By `row:col`. */
  private readonly squares = new RefCache<Square>(
    (key) => {
      const { base } = this.options;
      const material = base.clone();
      // `clone` copies the values; colors of the theme must stay common.
      material.uniforms = { ...base.uniforms };
      const square: Square = { material, own: [], shared: [] };
      if (this.loader) void this.load(key, square, this.loader);
      return square;
    },
    (square) => {
      square.material.dispose();
      this.releaseTextures(square);
    },
  );
  private readonly textures = new RefCache<Promise<ThreeModule.Texture>>(
    (path) => this.loadTexture(path, this.loader!),
    (texture) => { texture.then((t) => t.dispose(), () => {}); },
  );
  private loader: TextureLoader | null = null;
  private night = false;
  private loading = 0;

  constructor(
    private readonly THREE: typeof ThreeModule,
    private readonly options: GroundOptions,
  ) {}

  /** Number of squares being loaded. */
  get pending(): number {
    return this.loading;
  }

  /** Textures can be read from now on. */
  start(loader: TextureLoader): void {
    this.loader = loader;
    for (const [key, square] of this.squares) void this.load(key, square, loader);
  }

  /** Load the light of the night too, or stop doing so. */
  setNight(night: boolean): void {
    this.night = night;
    if (!night) return;
    for (const [key, square] of this.squares) if (hasOnlyDay(square)) void this.loadNight(key, square);
  }

  /** Material of the square that a block belongs to. */
  acquire(blockRow: number, blockCol: number): ThreeModule.Material {
    return this.squares.acquire(this.squareOf(blockRow, blockCol)).material;
  }

  release(blockRow: number, blockCol: number): void {
    this.squares.release(this.squareOf(blockRow, blockCol));
  }

  private squareOf(blockRow: number, blockCol: number): string {
    const { groundBlocks } = this.options;
    return `${Math.floor(blockRow / groundBlocks)}:${Math.floor(blockCol / groundBlocks)}`;
  }

  private async load(key: string, square: Square, loader: TextureLoader): Promise<void> {
    const { THREE, options } = this;
    const [row, col] = key.split(':').map(Number);
    this.loading++;
    try {
      const { layers, maskSize, masks, light, lightBorder } = await options.load(row, col);
      if (!this.squares.has(key, square)) return;
      const used = layers.slice(0, MAX_LAYERS);
      square.shared = used.map((layer) => layer.texture);
      const textures = await Promise.all(square.shared.map((path) => this.textures.acquire(path)));

      const lightTexture = (light && (await this.decodeLight(light, loader))) ?? this.pixel(128);
      const maskTextures = masks.map((image) => {
        const texture = new THREE.DataTexture(image, maskSize, maskSize);
        texture.magFilter = texture.minFilter = THREE.LinearFilter;
        texture.needsUpdate = true;
        return texture;
      });
      square.own = [...maskTextures, lightTexture];
      if (!this.squares.has(key, square)) {
        this.releaseTextures(square);
        return;
      }

      const { material } = square;
      const size = options.groundBlocks * options.blockSize;
      material.defines = { LAYERS: used.length, MASKS: Math.ceil((used.length - 1) / 4) };
      material.fragmentShader = material.fragmentShader.replace(
        '// ground layers', groundLayerCode(used.map((layer) => layer.projection)),
      );
      const shown = { value: 0 };
      Object.assign(material.uniforms, {
        shown,
        layerMaps: { value: textures },
        layerScales: { value: used.map((layer) => new THREE.Vector2(...layer.scale)) },
        masks: { value: maskTextures },
        lightMap: { value: lightTexture },
        lightBorder: { value: lightBorder },
        withNight: { value: false },
        night: options.night,
        square: {
          value: new THREE.Vector3(
            col * size - options.width / 2, row * size - options.length / 2, size,
          ),
        },
      });
      material.needsUpdate = true;
      if (this.night) await this.loadNight(key, square);
      options.fades.start(shown);
    } catch (e) {
      console.warn('[maps] Ground textures failed:', e);
      // Other squares may ask for the failed texture again.
      this.releaseTextures(square);
    } finally {
      this.loading--;
      options.onLoad();
    }
  }

  private async loadNight(key: string, square: Square): Promise<void> {
    const [row, col] = key.split(':').map(Number);
    this.loading++;
    try {
      const light = await this.options.loadLights(row, col);
      const texture = light && (await this.decodeLight(light, this.loader!));
      if (!texture) return;
      if (this.squares.has(key, square) && hasOnlyDay(square)) {
        const { lightMap, withNight } = square.material.uniforms;
        lightMap.value.dispose();
        square.own.splice(square.own.indexOf(lightMap.value), 1, texture);
        lightMap.value = texture;
        withNight.value = true;
      } else texture.dispose();
    } catch (e) {
      console.warn('[maps] Light of the night failed:', e);
    } finally {
      this.loading--;
      this.options.onLoad();
    }
  }

  private async decodeLight(data: Uint8Array, loader: TextureLoader): Promise<ThreeModule.Texture | null> {
    const texture = await loader.decode('light.dds', data);
    if (!texture) return null;
    texture.colorSpace = this.THREE.NoColorSpace;
    texture.wrapS = texture.wrapT = this.THREE.ClampToEdgeWrapping;
    // The files have no smaller images; made ones would mix the day with the night.
    texture.minFilter = this.THREE.LinearFilter;
    texture.generateMipmaps = false;
    return texture;
  }

  private async loadTexture(path: string, loader: TextureLoader): Promise<ThreeModule.Texture> {
    const loaded = await loader.load(path);
    if (!loaded) console.warn('[maps] Ground texture is missing:', path);
    const texture = loaded ?? this.pixel(128);
    // Layers are blended as the game does it, without converting colors to linear.
    texture.colorSpace = this.THREE.NoColorSpace;
    return texture;
  }

  private releaseTextures(square: Square): void {
    for (const texture of square.own) texture.dispose();
    for (const path of square.shared) this.textures.release(path);
    square.own = [];
    square.shared = [];
  }

  private pixel(gray: number): ThreeModule.Texture {
    const texture = new this.THREE.DataTexture(new Uint8Array([gray, gray, gray, 255]), 1, 1);
    texture.wrapS = texture.wrapT = this.THREE.RepeatWrapping;
    texture.needsUpdate = true;
    return texture;
  }
}

/** Whether the square has its light, but not that of the night. */
function hasOnlyDay({ material: { uniforms } }: Square): boolean {
  return uniforms.withNight?.value === false;
}
