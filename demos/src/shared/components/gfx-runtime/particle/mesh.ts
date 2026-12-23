// three.js binding for a particle simulation: owns an InstancedMesh + shader
// material + per-instance attribute buffers, and knows how to push SimState
// into them once per frame. Kept separate from the preview hook so the same
// binding can back both the ParticlePreview canvas and the upcoming ECM-side
// GFX runtime.

import { createElementTexture } from '../element-texture';
import { makeWarpSurface } from '../warp';
import type { ElementBody, GfxElement } from '../../gfx/types';
import type { BlendingProps } from '../decal/blend';
import { drawnPosition, type SimConfig, type SimState } from './simulation';

type ParticleBody = Extract<ElementBody, { kind: 'particle' }>;

/**
 * Optional binding-time inputs the consumer supplies. The preview resolves a
 * texture + three.js blending props ahead of calling this factory; the ECM
 * runtime may lazy-load them later. `null` is fine — the shader falls back to
 * a white-on-white quad with normal blending, which is also what the ECM
 * placeholder path wants before its texture pipeline is wired.
 */
export interface ParticleMeshInputs {
  texture?: any;
  blending?: BlendingProps;
}

export interface ParticleMesh {
  readonly object3D: any; // THREE.Object3D (specifically THREE.InstancedMesh)
  /** `alpha` multiplies the opacity of every particle, `localMs` drives the
   *  texture animation the particles share. Particles in world space don't
   *  inherit any size, `gfxScale` is the world scale of their GFX. */
  writeState(state: SimState, alpha?: number, localMs?: number, gfxScale?: number): void;
  /** Leaves the source texture alone: the caller owns it. */
  dispose(): void;
}

/**
 * How the engine turns particle quads (`A3DParticleSystemEx`): `billboard`
 * faces the screen (Fill_Vert_2D), `facing` stretches along the movement and
 * turns around it towards the camera, `flat` lies in the emitter's XY plane
 * (both Fill_Vert_3D).
 */
type QuadMode = 'billboard' | 'facing' | 'flat';

function quadMode(body: ParticleBody): QuadMode {
  if (!body.three_d_particle) return 'billboard';
  return body.facing ? 'facing' : 'flat';
}

/** Quad of a unit particle: corners at ±1, because the engine's particle width
 *  and height are half sides, shifted by the origin point. */
function createQuadGeometry(body: ParticleBody, mode: QuadMode, THREE: any): any {
  const geom = new THREE.PlaneGeometry(2, 2);
  const { position, uv } = geom.attributes;
  for (let i = 0; i < uv.count; i++) {
    const x = position.getX(i), y = position.getY(i);
    // V = 0 is the texture's first row. The 3D modes show the texture a
    // quarter turn around: its top edge points along +X.
    if (mode === 'billboard') uv.setXY(i, (1 + x) / 2, (1 - y) / 2);
    else uv.setXY(i, (1 - y) / 2, (1 - x) / 2);
  }
  const [orgX, orgY] = body.org_pt ?? [0.5, 0.5];
  // The billboard offset is applied in screen space, where Y points down.
  const ySign = mode === 'billboard' ? -1 : 1;
  geom.translate(1 - 2 * orgX, ySign * (1 - 2 * orgY), 0);
  return geom;
}

export function createParticleMesh(
  cfg: SimConfig,
  element: GfxElement,
  inputs: ParticleMeshInputs | null,
  three: any,
): ParticleMesh {
  const THREE = three;
  const quota = cfg.quota;
  const body = element.body as ParticleBody;
  const texture = inputs?.texture ? createElementTexture(inputs.texture, element, THREE) : null;
  // The engine animates one texture for all particles, unless each keeps the
  // random frame it was born with or plays the flipbook from its own birth;
  // then a tiled texture doesn't scroll either.
  const ownFrames = !!body.init_random_texture || !!body.is_use_par_uv;
  const ownFlipbook = !!body.is_use_par_uv && element.tex_interval > 0;
  const frames = Math.max(1, cfg.atlasFrames);
  const uvSize = (n: number) => (element.tile_mode ? n : 1 / n);

  const mode = quadMode(body);
  const [noScaleX, noScaleY] = body.no_scale ?? [false, false];
  const geom = createQuadGeometry(body, mode, THREE);
  // Per-instance attributes: alpha + atlasFrame.
  const instAlpha = new Float32Array(quota);
  const instAtlas = new Float32Array(quota);
  geom.setAttribute('instanceAlpha', new THREE.InstancedBufferAttribute(instAlpha, 1));
  geom.setAttribute('instanceAtlas', new THREE.InstancedBufferAttribute(instAtlas, 1));

  const material = new THREE.ShaderMaterial({
    defines: { [`QUAD_${mode.toUpperCase()}`]: '' },
    uniforms: {
      uNoScale: { value: new THREE.Vector2(Number(noScaleX), Number(noScaleY)) },
      uTex: { value: texture?.map ?? null },
      uHasTex: { value: texture ? 1 : 0 },
      uAlpha: { value: 1 },
      uUvMatrix: { value: texture?.map.matrix ?? new THREE.Matrix3() },
      uUvExchg: { value: element.uv_exchg ? 1 : 0 },
      uAtlasCols: { value: cfg.atlasCols },
      uFrameSize: { value: new THREE.Vector2(uvSize(cfg.atlasCols), uvSize(cfg.atlasRows)) },
    },
    vertexShader: PARTICLE_VERT,
    fragmentShader: PARTICLE_FRAG,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: true,
    ...(inputs?.blending ?? { blending: THREE.NormalBlending }),
  });

  const mesh = new THREE.InstancedMesh(geom, material, quota);
  mesh.count = 0;
  mesh.frustumCulled = false; // particles bloom beyond initial bounds
  if (element.warp) {
    makeWarpSurface(mesh, material, 'texture2D(uTex, vUv)', 'vWarp * vAlpha * uAlpha', THREE);
  }
  // Ensure instanceColor is allocated so we can set per-instance RGB.
  if (!mesh.instanceColor) {
    mesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(quota * 3),
      3,
    );
  }

  // Scratch objects reused every frame.
  const tmpMat = new THREE.Matrix4();
  const tmpQuat = new THREE.Quaternion();
  const tmpTurn = new THREE.Quaternion();
  const tmpPos = new THREE.Vector3();
  const tmpScale = new THREE.Vector3();
  const tmpColor = new THREE.Color();
  const tmpDir = new THREE.Vector3();
  const xAxis = new THREE.Vector3(1, 0, 0);
  const zAxis = new THREE.Vector3(0, 0, 1);

  function writeState(state: SimState, alpha = 1, localMs = 0, gfxScale = 1): void {
    material.uniforms.uAlpha.value = alpha;
    if (!ownFrames) texture?.update(localMs);
    const alive = state.alive;
    const count = alive.length;
    // The scale of the keypoint doesn't affect flat particles in world space,
    // and NoScale switches off all scales of a billboard.
    const worldScale = !state.emitter ? 1 : mode === 'flat' ? gfxScale : state.emitter.scale;
    const sizeX = body.particle_width * (mode === 'billboard' && noScaleX ? 1 : worldScale);
    const sizeY = body.particle_height * (mode === 'billboard' && noScaleY ? 1 : worldScale);

    // Position is integrated every frame → matrix always needs a write.
    for (let i = 0; i < count; i++) {
      const p = alive[i];
      if (cfg.dragPow === undefined) tmpPos.set(p.px, p.py, p.pz);
      else tmpPos.fromArray(drawnPosition(p, state, cfg));
      if (mode === 'facing') {
        // Engine quirk: +X points back along the path, but along the emission
        // direction while the particle stands still.
        tmpDir.set(p.oldX - p.px, p.oldY - p.py, p.oldZ - p.pz);
        if (tmpDir.lengthSq() < 1e-12) tmpDir.set(p.dx, p.dy, p.dz);
        tmpQuat.setFromUnitVectors(xAxis, tmpDir.normalize());
      } else {
        tmpQuat.setFromAxisAngle(zAxis, p.rot);
        if (mode === 'flat' && p.turn) tmpQuat.premultiply(tmpTurn.fromArray(p.turn));
      }
      tmpScale.set(
        sizeX * (noScaleX ? 1 : p.scale),
        sizeY * (noScaleY ? 1 : p.scale),
        1,
      );
      tmpMat.compose(tmpPos, tmpQuat, tmpScale);
      mesh.setMatrixAt(i, tmpMat);
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;

    if (ownFlipbook) {
      for (let i = 0; i < count; i++) {
        const { atlasFrame, age } = alive[i];
        instAtlas[i] = (atlasFrame + Math.floor(age * 1000 / element.tex_interval)) % frames;
      }
      geom.attributes.instanceAtlas.needsUpdate = true;
    }

    // Color / alpha / atlas are sampled at spawn and held for life —
    // only rewrite slots that changed ownership this tick (births +
    // swap-remove targets).
    const dirty = state.dirtyIndices;
    if (dirty.length > 0) {
      for (let k = 0; k < dirty.length; k++) {
        const i = dirty[k];
        if (i >= count) continue;
        const p = alive[i];
        tmpColor.setRGB(p.r, p.g, p.b);
        mesh.setColorAt(i, tmpColor);
        instAlpha[i] = p.a;
        if (!ownFlipbook) instAtlas[i] = p.atlasFrame;
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      (geom.attributes.instanceAlpha as any).needsUpdate = true;
      (geom.attributes.instanceAtlas as any).needsUpdate = true;
    }
  }

  function dispose(): void {
    geom.dispose();
    material.dispose();
    texture?.dispose();
  }

  return { object3D: mesh, writeState, dispose };
}

// --- Shaders --------------------------------------------------------------

// Vertex: place each instance's quad according to its QuadMode. ShaderMaterial
// auto-injects `position`, `uv`, `instanceMatrix`, `instanceColor`,
// `modelViewMatrix`, `projectionMatrix` — we only declare our custom
// per-instance attributes and uniforms.
const PARTICLE_VERT = /* glsl */ `
attribute float instanceAlpha;
attribute float instanceAtlas;

uniform mat3 uUvMatrix;
uniform float uUvExchg;
uniform float uAtlasCols;
uniform vec2 uFrameSize;
uniform vec2 uNoScale;

varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;
// How far a space warp shifts the picture, as a share of the screen.
varying vec2 vWarp;

void main() {
  vWarp = vec2(1.0);
#ifdef QUAD_FLAT
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
#else
  vec3 instTranslate = instanceMatrix[3].xyz;
  vec2 instScale = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
  vec3 localX = instanceMatrix[0].xyz / max(instScale.x, 1e-6);
  // Scale of the GFX and its keypoints.
  float parentScale = length(modelMatrix[0].xyz);

#ifdef QUAD_FACING
  vec3 center = (modelMatrix * vec4(instTranslate, 1.0)).xyz;
  vec3 axis = mat3(modelMatrix) * localX / max(parentScale, 1e-6);
  // Zero when the path points at the camera: the quad collapses, never NaN.
  vec3 up = cross(center - cameraPosition, axis);
  up /= max(length(up), 1e-6);
  vec2 corner = position.xy * instScale * parentScale;
  gl_Position = projectionMatrix * viewMatrix
    * vec4(center + axis * corner.x + up * corner.y, 1.0);
#else
  // Billboard: push the center into view space and offset along view-space
  // right/up. The instance rotation is around the view axis, so its local X
  // is (cos, sin, 0). NoScale also switches the parent scale off here.
  vec2 halfSize = instScale * mix(vec2(parentScale), vec2(1.0), uNoScale);
  vec2 corner = position.xy * halfSize;
  vec4 mvPos = modelViewMatrix * vec4(instTranslate, 1.0);
  mvPos.xy += mat2(localX.x, localX.y, -localX.y, localX.x) * corner;
  gl_Position = projectionMatrix * mvPos;
  // Space warp shifts by the half side on screen, less as the quad fills it.
  vWarp = halfSize * vec2(projectionMatrix[0][0], projectionMatrix[1][1]) / gl_Position.w / 2.0;
  float room = 1.0 - 4.0 * max(vWarp.x * vWarp.x, vWarp.y * vWarp.y);
  vWarp = room < 0.1 ? vec2(0.0) : min(vWarp * room, 0.5);
#endif
#endif

  // The matrix shows the frame shared by all particles (the first one if they
  // have their own); shift it to the frame of this instance.
  vec2 frame = vec2(mod(instanceAtlas, uAtlasCols), floor(instanceAtlas / uAtlasCols))
    * uFrameSize;
  vUv = (uUvMatrix * vec3(uv, 1.0)).xy + mix(frame, frame.yx, uUvExchg);

  vColor = instanceColor;
  vAlpha = instanceAlpha;
}
`;

const PARTICLE_FRAG = /* glsl */ `
varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;
varying vec2 vWarp;
uniform sampler2D uTex;
uniform int uHasTex;
uniform float uAlpha;

void main() {
  vec4 tex = vec4(1.0, 1.0, 1.0, 1.0);
  if (uHasTex == 1) {
    tex = texture2D(uTex, vUv);
  }
  gl_FragColor = vec4(tex.rgb * vColor, tex.a * vAlpha * uAlpha);
}
`;
