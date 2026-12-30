import type * as ThreeModule from 'three';
import type { DDSLoader as DDSLoaderCtor } from 'three/addons/loaders/DDSLoader.js';
import type { PackageView } from '@shared/package';
import { loadThreeTexture } from '@shared/components/model-viewer/internal/texture';
import type { AutoangelModule } from '../types/autoangel';

interface Entry {
  material: ThreeModule.MeshLambertMaterial;
  users: number;
}

/** Materials of buildings by texture path, kept while something uses them. */
export class BuildingMaterials {
  private readonly entries = new Map<string, Entry>();
  private readonly dds: DDSLoaderCtor;
  private loading = 0;

  constructor(
    private readonly THREE: typeof ThreeModule,
    DDSLoader: typeof DDSLoaderCtor,
    private readonly wasm: AutoangelModule,
    private readonly pkg: PackageView,
    private readonly canUseCompressed: boolean,
    /** A texture has loaded or failed. */
    private readonly onLoad: () => void,
  ) {
    this.dds = new DDSLoader();
  }

  /** Number of textures being loaded. */
  get pending(): number {
    return this.loading;
  }

  acquire(path: string): ThreeModule.Material {
    let entry = this.entries.get(path);
    if (!entry) {
      const material = new this.THREE.MeshLambertMaterial({ color: '#a9a493', side: this.THREE.DoubleSide });
      entry = { material, users: 0 };
      this.entries.set(path, entry);
      void this.loadTexture(path, entry);
    }
    entry.users++;
    return entry.material;
  }

  release(path: string): void {
    const entry = this.entries.get(path);
    if (!entry || --entry.users > 0) return;
    this.entries.delete(path);
    entry.material.map?.dispose();
    entry.material.dispose();
  }

  private async loadTexture(path: string, entry: Entry): Promise<void> {
    this.loading++;
    try {
      const data = await this.pkg.read(path);
      if (!data || entry.users === 0) return;
      const texture: ThreeModule.Texture | null =
        this.compressedTexture(path, data) ?? (await loadThreeTexture(this.wasm, data, path));
      if (!texture) return;
      if (entry.users === 0) {
        texture.dispose();
        return;
      }
      texture.wrapS = texture.wrapT = this.THREE.RepeatWrapping;
      texture.anisotropy = 4;
      entry.material.map = texture;
      entry.material.color.set('#ffffff');
      entry.material.alphaTest = 0.5;
      entry.material.needsUpdate = true;
    } catch (e) {
      console.warn('[maps] Texture load failed:', path, e);
    } finally {
      this.loading--;
      this.onLoad();
    }
  }

  /** DDS data uploaded as is takes 4-8 times less video memory than decoded. */
  private compressedTexture(path: string, data: Uint8Array): ThreeModule.Texture | null {
    if (!this.canUseCompressed || !path.endsWith('.dds')) return null;
    const { THREE } = this;
    const bytes = new Uint8Array(data);
    const parsed = this.dds.parse(bytes.buffer, true);
    const mipmaps = parsed.mipmaps as ThreeModule.CompressedTextureMipmap[] | undefined;
    // The loader reports uncompressed and unknown files with other formats.
    const isCompressed = [
      THREE.RGB_S3TC_DXT1_Format, THREE.RGBA_S3TC_DXT3_Format, THREE.RGBA_S3TC_DXT5_Format,
    ].includes(parsed.format as never);
    if (!mipmaps?.length || !isCompressed) return null;

    // DXT1 may have transparent texels, which the RGB format would draw black.
    const format = parsed.format === THREE.RGB_S3TC_DXT1_Format
      ? THREE.RGBA_S3TC_DXT1_Format
      : (parsed.format as ThreeModule.CompressedPixelFormat);
    const texture = new THREE.CompressedTexture(mipmaps, parsed.width, parsed.height, format);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = mipmaps.length > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }
}
