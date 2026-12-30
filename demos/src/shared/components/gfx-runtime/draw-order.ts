import type { Material, Mesh, Object3D } from 'three';
import type { GfxElement } from '../gfx/types';

/** `renderOrder` by `RenderLayer`: normal, then in turn one step further
 *  behind and in front (`GFX_RENDER_LAYER_*`). */
const LAYER_ORDER = [0, -1, 1, -2, 2, -3, 3, -4, 4];

/**
 * Puts the meshes of a freshly spawned element into its `RenderLayer`, shared
 * by all effects of the scene (the rest of it is drawn before them, as in the
 * engine), and lifts `ZEnable: 0` elements over everything
 * that would hide them. Nested elements under `root` keep their own settings.
 */
export function applyDrawOrder(
  root: Object3D, element: Pick<GfxElement, 'render_layer' | 'z_enable' | 'warp'>,
): void {
  const order = LAYER_ORDER[element.render_layer] ?? 0;
  const visit = (object: Object3D) => {
    if (object.userData.gfxOrdered) return;
    const material = (object as Mesh).material as Material | undefined;
    if (material) {
      // Space warp is drawn after all layers (warp.ts).
      if (!element.warp) object.renderOrder = order;
      if (element.z_enable === 0) material.depthTest = false;
      // three draws the back sides of transparent surfaces first, the engine all at once.
      material.forceSinglePass = true;
    }
    object.children.forEach(visit);
  };
  visit(root);
  root.userData.gfxOrdered = true;
}
