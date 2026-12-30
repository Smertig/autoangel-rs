import type * as ThreeModule from 'three';
import { RefCache } from './ref-cache';
import type { TextureLoader } from './texture-loader';

/** Materials of buildings by texture path, kept while something uses them. */
export class BuildingMaterials {
  private readonly materials = new RefCache<ThreeModule.MeshLambertMaterial>(
    (path) => {
      const material = new this.THREE.MeshLambertMaterial({ color: '#a9a493', side: this.THREE.DoubleSide });
      void this.loadTexture(path, material);
      return material;
    },
    (material) => {
      material.map?.dispose();
      material.dispose();
    },
  );
  private loading = 0;

  constructor(
    private readonly THREE: typeof ThreeModule,
    private readonly textures: TextureLoader,
    /** A texture has loaded or failed. */
    private readonly onLoad: () => void,
  ) {}

  /** Number of textures being loaded. */
  get pending(): number {
    return this.loading;
  }

  acquire(path: string): ThreeModule.Material {
    return this.materials.acquire(path);
  }

  release(path: string): void {
    this.materials.release(path);
  }

  private async loadTexture(path: string, material: ThreeModule.MeshLambertMaterial): Promise<void> {
    this.loading++;
    try {
      const texture = await this.textures.load(path);
      if (!texture) return;
      if (!this.materials.has(path, material)) {
        texture.dispose();
        return;
      }
      material.map = texture;
      material.color.set('#ffffff');
      material.alphaTest = 0.5;
      material.needsUpdate = true;
    } catch (e) {
      console.warn('[maps] Texture load failed:', path, e);
    } finally {
      this.loading--;
      this.onLoad();
    }
  }
}
