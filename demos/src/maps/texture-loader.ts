import type * as ThreeModule from 'three';
import type { DDSLoader as DDSLoaderCtor } from 'three/addons/loaders/DDSLoader.js';
import { loadThreeTexture } from '@shared/components/model-viewer/internal/texture';
import type { PackageView } from '@shared/package';
import type { AutoangelModule } from '../types/autoangel';

/** Loads tiling textures from archives, as compressed ones where the device allows. */
export class TextureLoader {
  private readonly dds: DDSLoaderCtor;
  private readonly canUseCompressed: boolean;

  constructor(
    private readonly THREE: typeof ThreeModule,
    DDSLoader: typeof DDSLoaderCtor,
    renderer: ThreeModule.WebGLRenderer,
    private readonly wasm: AutoangelModule,
    private readonly pkg: PackageView,
  ) {
    this.dds = new DDSLoader();
    this.canUseCompressed = renderer.extensions.has('WEBGL_compressed_texture_s3tc');
  }

  /** Null when the archives have no such texture. */
  async load(path: string): Promise<ThreeModule.Texture | null> {
    const data = await this.pkg.read(path);
    return data && this.decode(path, data);
  }

  async decode(path: string, data: Uint8Array): Promise<ThreeModule.Texture | null> {
    const texture: ThreeModule.Texture | null =
      this.compressed(path, data) ?? (await loadThreeTexture(this.wasm, data, path));
    if (!texture) return null;
    texture.wrapS = texture.wrapT = this.THREE.RepeatWrapping;
    texture.anisotropy = 4;
    return texture;
  }

  /** DDS data uploaded as is takes 4-8 times less video memory than decoded. */
  private compressed(path: string, data: Uint8Array): ThreeModule.Texture | null {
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
