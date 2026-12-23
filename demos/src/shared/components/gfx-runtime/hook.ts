export interface HookSpec {
  hookName: string;
  hookOffset: [number, number, number];
  hookYaw: number;
  hookPitch: number;
  hookRot: number;
  bindParent: boolean;
}

/**
 * Resolves an ECM event's `hookName` to the attachment point Object3D. The
 * caller is responsible for preferring hooks (HH_zui, HH_lefthandweapon, …)
 * over bones of the same name — hooks are what ECM events actually target.
 * Returns `undefined` if the name doesn't match anything, in which case
 * `attachToHook` falls back to the scene root.
 */
export type AttachPointResolver = (name: string) => any | undefined;

/**
 * Parent `root` to the appropriate node based on `spec`. Mutates `root`'s
 * parent + local transform; `root.scale` stays the caller's.
 *
 * Like the engine's `CalcGfxParentTM`, the event offset and rotation are
 * relative to the attachment point, or to the model itself (`sceneRoot`) when
 * the event names no hook.
 *
 * Hooks of scaled bones stretch the offset by `userData.offsetScale`.
 *
 * The engine composes the hook rotation as RotX(pitch) * RotY(yaw) * RotZ(rot)
 * with D3D row vectors: pitch is applied to the effect first, roll last. In
 * three's column-vector Euler terms that is order 'ZYX'. Verified on real
 * weapon CoGfx: with this order the effect's long axis lines up with the
 * weapon handle both for yaw+rot only and for all three angles set.
 */
export function attachToHook(
  root: any, // THREE.Object3D
  spec: HookSpec,
  findAttachPoint: AttachPointResolver,
  sceneRoot: any,
): void {
  const attachPoint = (spec.hookName ? findAttachPoint(spec.hookName) : undefined) ?? sceneRoot;
  root.position.set(...spec.hookOffset).multiplyScalar(attachPoint.userData?.offsetScale ?? 1);
  root.rotation.set(spec.hookPitch, spec.hookYaw, spec.hookRot, 'ZYX');
  attachPoint.add(root);
  // Freeze at the spawn location: `attach` keeps the world transform, so
  // subsequent bone motion doesn't drag the effect.
  if (!spec.bindParent) sceneRoot.attach(root);
}
