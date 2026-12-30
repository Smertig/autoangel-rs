import type * as ThreeModule from 'three';
import type { Fades } from './fades';
import type { PaperUniforms, sketchBuildings } from './building-sketch';
import { RefCache } from './ref-cache';
import type { TextureLoader } from './texture-loader';
import type { LightUniforms } from './zones';

/** Materials of buildings and trees by texture path, kept while something uses them. */
export class BuildingMaterials {
  private readonly materials = new RefCache<ThreeModule.MeshLambertMaterial>(
    (path) => {
      const material = new this.THREE.MeshLambertMaterial({
        side: this.THREE.DoubleSide, vertexColors: this.options.baked,
      });
      const textured = { value: 0 };
      this.options.sketch(material, this.paper, textured, this.light);
      this.waiting.set(material, () => this.loadTexture(path, material, textured));
      material.onBeforeRender = () => this.startLoading(material);
      return material;
    },
    (material) => {
      this.waiting.delete(material);
      material.map?.dispose();
      material.dispose();
    },
  );
  /** Loads the texture of a material that has not been in view yet. */
  private readonly waiting = new Map<ThreeModule.Material, () => Promise<void>>();
  private loading = 0;

  constructor(
    private readonly THREE: typeof ThreeModule,
    private readonly textures: TextureLoader,
    /** Uniforms of the terrain with the colors of the theme. */
    private readonly paper: PaperUniforms,
    private readonly light: LightUniforms,
    private readonly fades: Fades,
    /** A texture has loaded or failed. */
    private readonly onLoad: () => void,
    private readonly options: {
      sketch: typeof sketchBuildings;
      /** Whether the light is in the colors of vertices. */
      baked: boolean;
    },
  ) {}

  /** Number of textures still to be loaded. */
  get pending(): number {
    return this.loading + this.waiting.size;
  }

  /** Load what is out of view once everything in view has loaded; called after each frame. */
  loadRest(): void {
    if (this.loading > 0) return;
    for (const material of [...this.waiting.keys()]) this.startLoading(material);
  }

  acquire(path: string): ThreeModule.Material {
    return this.materials.acquire(path);
  }

  release(path: string): void {
    this.materials.release(path);
  }

  private startLoading(material: ThreeModule.Material): void {
    const load = this.waiting.get(material);
    this.waiting.delete(material);
    void load?.();
  }

  private async loadTexture(
    path: string, material: ThreeModule.MeshLambertMaterial, textured: ThreeModule.IUniform<number>,
  ): Promise<void> {
    this.loading++;
    try {
      const texture = await this.textures.load(path);
      if (!texture) return;
      if (!this.materials.has(path, material)) {
        texture.dispose();
        return;
      }
      material.map = texture;
      material.visible = true;
      material.needsUpdate = true;
      this.fades.start(textured);
    } catch (e) {
      console.warn('[maps] Texture load failed:', path, e);
    } finally {
      this.loading--;
      this.onLoad();
    }
  }
}
