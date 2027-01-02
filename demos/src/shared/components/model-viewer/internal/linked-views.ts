import type { HoverView } from '@shared/components/hover-preview/types';
import { getThree } from './three';

/** Lets the user turn several views, all together. Returns what to pass as `onView` of each. */
export function createLinkedViews(): (view: HoverView) => () => void {
  const views = new Set<{ view: HoverView; controls: any }>();
  let isFollowing = false;

  const follow = (from: any, { view, controls }: { view: HoverView; controls: any }) => {
    isFollowing = true;
    view.camera.position.copy(from.object.position);
    controls.target.copy(from.target);
    controls.update();
    isFollowing = false;
    view.redraw();
  };

  return (view) => {
    const { OrbitControls } = getThree();
    const controls = new OrbitControls(view.camera as any, view.canvas);
    controls.target.copy(view.center);
    controls.update();
    const added = { view, controls };
    const [other] = views;
    if (other) follow(other.controls, added);
    views.add(added);
    controls.addEventListener('change', () => {
      if (isFollowing) return;
      for (const linked of views) {
        if (linked === added) view.redraw();
        else follow(controls, linked);
      }
    });
    return () => {
      views.delete(added);
      controls.dispose();
    };
  };
}
