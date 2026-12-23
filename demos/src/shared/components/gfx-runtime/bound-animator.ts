import { createKeypointAnimator, type KeypointAnimator } from './keypoint-animator';
import { applyKeypointTransform } from '../gfx/util/keypointApply';
import type { GfxElement } from '../../../types/autoangel';

const startMs = (element: GfxElement) => element.key_point_set?.start_time ?? 0;

/**
 * Animator of an element that may follow another one of the same file
 * (`BindEle`, engine `A3DGFXElement::GetCurKeyPoint`): it takes the position
 * and the direction of that element, keeps its own scale, rotation and color,
 * and is hidden while either of them is inactive.
 *
 * Keypoints depend on nothing but time, so the element runs a copy of the
 * other's animator instead of waiting for its runtime.
 */
export function createBoundAnimator(
  element: GfxElement,
  siblings: readonly GfxElement[] | undefined,
  /** Elements that follow this one, to stop at a cycle. */
  followers: readonly GfxElement[] = [],
): KeypointAnimator | null {
  const own = createKeypointAnimator(element);
  if (!own || !element.bind_ele) return own;
  const target = siblings?.find((el) => el.name === element.bind_ele);
  const chain = [...followers, element];
  if (!target || chain.includes(target)) return own;
  const leader = createBoundAnimator(target, siblings, chain);
  if (!leader) return own;

  // Animators count from the start of their element.
  const lagMs = startMs(element) - startMs(target);
  return {
    ...own,
    tickTo(elapsedMs, object) {
      const leaderMs = elapsedMs + lagMs;
      const leading = leaderMs >= 0 ? leader.tickTo(leaderMs, object) : null;
      const leaderActive = leading !== null && object.visible;
      const sample = own.tickTo(elapsedMs, object);
      if (leading) {
        sample.position = leading.position;
        sample.direction = leading.direction;
        applyKeypointTransform(sample, object);
      }
      object.visible &&= leaderActive;
      return sample;
    },
    finished: () => own.finished() || leader.finished(),
  };
}
