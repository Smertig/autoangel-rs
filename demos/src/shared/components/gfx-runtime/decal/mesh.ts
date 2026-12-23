import type { Object3D, Texture, Vector2 } from 'three';
import type { Sample } from '../../gfx/util/keypointApply';
import { decalBlendingProps } from './blend';
import { createElementTexture, type ElementTexture } from '../element-texture';
import { writeStoredColors } from '../shader-patch';
import { makeWarpSurface, SCREEN_WARP_GLSL } from '../warp';
import type { ElementBody, GfxElement } from '../../gfx/types';

type DecalBody = Extract<ElementBody, { kind: 'decal' }>;

export interface DecalMesh {
  /** Mesh for type 100; Sprite for 101; Group of two meshes for 102. */
  readonly object3D: Object3D;
  /** Replace the texture uniform. Caller owns the texture lifecycle —
   *  `dispose()` does not touch it. */
  setTexture(tex: Texture | null): void;
  /** Apply KPS color + atlas frame. `localMs` feeds atlas advance, `alpha`
   *  multiplies the KPS opacity.
   *  Position/scale/direction belong to the parent group the keypoint
   *  animator drives, not to this mesh. */
  writeFrame(sample: Sample, localMs: number, alpha?: number): void;
  /** Set the rotation: rot_from_view billboard (type 100) plus the
   *  rad_2d roll. Call every tick — the camera moves without keypoints. */
  orient(rad2d: number): void;
  dispose(): void;
}

/**
 * Engine `m_fZOffset`: depth-test the sprite as if it were this much closer to
 * the camera, without moving or resizing it on screen.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function offsetSpriteDepth(material: any, uZOffset: { value: number }): void {
  const patch = material.onBeforeCompile;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  material.onBeforeCompile = (shader: any, renderer: any) => {
    patch.call(material, shader, renderer);
    shader.uniforms.uZOffset = uZOffset;
    shader.vertexShader = `uniform float uZOffset;\n${shader.vertexShader}`.replace(
      '#include <logdepthbuf_vertex>',
      /* glsl */ `
      // Past the near plane the engine clamps the depth, so stay in front.
      float shiftedZ = min(mvPosition.z + uZOffset * length(modelMatrix[2].xyz), -1e-4);
      vec4 shifted = projectionMatrix * vec4(0.0, 0.0, shiftedZ, 1.0);
      gl_Position.z = clamp(shifted.z / shifted.w, -1.0, 1.0) * gl_Position.w;
      #include <logdepthbuf_vertex>`,
    );
  };
}

/** Passes the strength of the sprite's space warp to its fragment shader. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function addWarpStrength(material: any, halfSize: Vector2): void {
  const patch = material.onBeforeCompile;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  material.onBeforeCompile = (shader: any, renderer: any) => {
    patch.call(material, shader, renderer);
    shader.uniforms.uHalfSize = { value: halfSize };
    shader.vertexShader = `uniform vec2 uHalfSize;\nvarying vec2 vWarp;\n${
      shader.vertexShader.replace('void main() {', `${SCREEN_WARP_GLSL}void main() {`).replace(
        '#include <fog_vertex>',
        `#include <fog_vertex>
        vWarp = screenWarp(uHalfSize * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)));`,
      )}`;
    shader.fragmentShader = `varying vec2 vWarp;\n${shader.fragmentShader}`;
  };
  // The default key is the source of the patch, the same with and without a depth offset.
  const depthKey = patch.toString();
  material.customProgramCacheKey = () => `warp strength ${depthKey}`;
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
  const xSign = body.rot_from_view && element.type_id === 100 ? -1 : 1;
  // Type 101 applies its Y offset in screen space, where Y points down.
  const ySign = element.type_id === 101 ? -1 : 1;
  const [noScaleX, noScaleY] = body.no_scale ?? [false, false];
  const zOffset = body.z_offset ?? 0;
  const uZOffset = { value: zOffset };

  const Material = element.type_id === 101 ? THREE.SpriteMaterial : THREE.MeshBasicMaterial;
  const material = new Material({
    map: null,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    ...decalBlendingProps(element.src_blend, element.dest_blend, THREE),
  });
  writeStoredColors(material);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const geometries: any[] = [];
  const buildQuad = () => {
    const g = new THREE.PlaneGeometry(quadW, quadH);
    g.translate(xSign * (0.5 - orgPtX) * quadW, ySign * (0.5 - orgPtY) * quadH, 0);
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
  } else if (element.type_id === 101) {
    // Engine Fill_Verts_2D: a quad parallel to the screen at the keypoint
    // position, which is what a sprite is.
    const sprite = new THREE.Sprite(material);
    sprite.geometry = buildQuad(); // the default one is shared by all sprites
    object3D = sprite;
    if (zOffset) offsetSpriteDepth(material, uZOffset);
    if (element.warp) {
      addWarpStrength(material, new THREE.Vector2(quadW / 2, quadH / 2));
      makeWarpSurface(sprite, material, 'texture2D(map, vMapUv)', 'vWarp * opacity', THREE);
    }
  } else {
    // Engine Fill_Verts_3D default → flat XY quad with org_pt offset.
    const mesh = new THREE.Mesh(buildQuad(), material);
    if (element.warp) {
      makeWarpSurface(mesh, material, 'texture2D(map, vMapUv)', 'vec2(0.5 * opacity)', THREE);
    }
    object3D = mesh;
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
      if (element.type_id === 101) {
        material.rotation = rad2d;
        return;
      }
      if (body.rot_from_view) {
        updateBillboard();
        object3D.quaternion.copy(billboard);
      } else {
        object3D.quaternion.identity();
      }
      object3D.rotateZ(rad2d);
    },
    writeFrame(sample, localMs, alpha = 1) {
      const a = Math.min(1, ((sample.color >>> 24) & 0xff) / 255 * alpha);
      const r = ((sample.color >>> 16) & 0xff) / 255;
      const g = ((sample.color >>> 8) & 0xff) / 255;
      const b = (sample.color & 0xff) / 255;
      material.color.setRGB(r, g, b);
      material.opacity = a;
      // Engine Update_Billboard / Update_3D bail when alpha < 5 (out of 255),
      // but space warp takes another path.
      material.visible = !!element.warp || a * 255 >= 5;

      // The parent group carries the keypoint scale; undo it where the engine
      // doesn't apply it.
      const undoScale = 1 / (sample.scale || 1);
      if (element.type_id !== 102) {
        object3D.scale.set(noScaleX ? undoScale : 1, noScaleY ? undoScale : 1, 1);
      }
      uZOffset.value = zOffset * undoScale;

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
