import type { Object3D, Texture } from 'three';
import type { Sample } from '../../gfx/util/keypointTrack';
import { decalBlendingProps } from './blend';
import { createElementTexture, type ElementTexture } from '../element-texture';
import type { ElementBody, GfxElement } from '../../gfx/types';

type DecalBody = Extract<ElementBody, { kind: 'decal' }>;

export interface DecalMesh {
  /** Mesh for type 100; Group of two meshes for type 102. */
  readonly object3D: Object3D;
  /** Replace the texture uniform. Caller owns the texture lifecycle —
   *  `dispose()` does not touch it. */
  setTexture(tex: Texture | null): void;
  /** Apply KPS color + atlas frame. `localMs` feeds atlas advance, `alpha`
   *  multiplies the KPS opacity.
   *  Position/scale/direction belong to the parent group the keypoint
   *  animator drives, not to this mesh. */
  writeFrame(sample: Sample, localMs: number, alpha?: number): void;
  /** Set the mesh rotation: rot_from_view billboard (type 100) plus the
   *  rad_2d roll. Call every tick — the camera moves without keypoints. */
  orient(rad2d: number): void;
  dispose(): void;
}

export function createDecalMesh(
  body: DecalBody,
  element: GfxElement,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  three: any,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  camera: any | null = null, // THREE.Camera, for rot_from_view
): DecalMesh {
  const THREE = three;
  const orgPtX = body.org_pt ? body.org_pt[0] : 0.5;
  const orgPtY = body.org_pt ? body.org_pt[1] : 0.5;
  // The engine stores half sides (A3DDecalEx::m_fWidth, m_fHeight).
  const quadW = Math.max(0.01, 2 * body.width);
  const quadH = Math.max(0.01, 2 * body.height);
  // The billboard basis below runs the quad's +X along the engine's -vUp.
  const xSign = body.rot_from_view && element.type_id !== 102 ? -1 : 1;

  const material = new THREE.MeshBasicMaterial({
    map: null,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    ...decalBlendingProps(element.src_blend, element.dest_blend, THREE),
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const geometries: any[] = [];
  const buildQuad = () => {
    const g = new THREE.PlaneGeometry(quadW, quadH);
    g.translate(xSign * (0.5 - orgPtX) * quadW, (0.5 - orgPtY) * quadH, 0);
    // Engine quads show the texture's first row (V = 0) at the top edge.
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    geometries.push(g);
    return g;
  };

  let object3D: Object3D;
  if (element.type_id === 102) {
    // Engine Update_Billboard emits 8 verts = two intersecting quads
    // (XY plane at z=0 + YZ plane at x=0, same centered, same material).
    const group = new THREE.Group();
    const m1 = new THREE.Mesh(buildQuad(), material);
    const m2 = new THREE.Mesh(buildQuad(), material);
    m2.rotation.y = Math.PI / 2;
    group.add(m1);
    group.add(m2);
    object3D = group;
  } else {
    // Engine Fill_Verts_3D default → flat XY quad with org_pt offset.
    object3D = new THREE.Mesh(buildQuad(), material);
  }

  let texture: ElementTexture | null = null;

  // Scratch for rot_from_view; allocating per frame would churn at 60Hz.
  const sView = new THREE.Vector3();
  const sDir = new THREE.Vector3(0, 0, 1);
  const sUp = new THREE.Vector3();
  const sBasis = new THREE.Matrix4();
  // Last valid billboard rotation. Starts from the basis for a camera on the
  // parent's -X side so a first frame looking straight along the axis still
  // gets the billboard plane, not the flat default.
  const billboard = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(
      new THREE.Vector3(0, 1, 0), sDir, new THREE.Vector3(1, 0, 0),
    ),
  );

  // Engine rot_from_view: the quad's height runs along the element's +Z (vDir)
  // and the quad turns around that axis to face the camera:
  // newPos = y*vDir - x*vUp + z*vView. Built in the parent
  // (keypoint) frame so the element direction and hook rotation carry over.
  // When the camera looks straight along vDir the turn is undefined; keep the
  // previous one instead of snapping.
  const updateBillboard = () => {
    const parent = object3D.parent;
    if (!camera || !parent) return;
    parent.updateWorldMatrix(true, false);
    camera.getWorldPosition(sView);
    parent.worldToLocal(sView).negate(); // element origin − camera
    sUp.crossVectors(sView, sDir);
    if (sUp.lengthSq() < 1e-12) return;
    sView.crossVectors(sDir, sUp);
    sUp.normalize();
    sView.normalize();
    sBasis.makeBasis(sUp.negate(), sDir, sView);
    billboard.setFromRotationMatrix(sBasis);
  };

  return {
    object3D,
    setTexture(tex) {
      texture?.dispose();
      texture = tex ? createElementTexture(tex, element, three) : null;
      material.map = texture?.map ?? null;
      material.needsUpdate = true;
    },
    orient(rad2d) {
      // rad_2d is a 2D roll; engine applies it via kp matrix for type 100.
      // Type 102 cross is axis-aligned in local space, no rad_2d.
      if (element.type_id === 102) return;
      if (body.rot_from_view) {
        updateBillboard();
        object3D.quaternion.copy(billboard);
      } else {
        object3D.quaternion.identity();
      }
      object3D.rotateZ(rad2d);
    },
    writeFrame(sample, localMs, alpha = 1) {
      const a = ((sample.color >>> 24) & 0xff) / 255 * alpha;
      const r = ((sample.color >>> 16) & 0xff) / 255;
      const g = ((sample.color >>> 8) & 0xff) / 255;
      const b = (sample.color & 0xff) / 255;
      material.color.setRGB(r, g, b);
      material.opacity = a;
      // Engine Update_Billboard / Update_3D bail when alpha < 5 (out of 255).
      material.visible = a * 255 >= 5;

      texture?.update(localMs);
    },
    dispose() {
      texture?.dispose();
      material.dispose();
      for (const g of geometries) g.dispose();
      // Texture is owned by the caller (preload cache or standalone preview).
      if (object3D.parent) object3D.removeFromParent?.();
    },
  };
}
