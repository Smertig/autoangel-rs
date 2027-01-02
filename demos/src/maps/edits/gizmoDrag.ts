import type { GizmoChange, GizmoDrag } from '../gizmo';
import { flipZ } from '../location';
import type { BuildingPose, Vec3 } from '../worker-protocol';
import { rotateAround } from './types';
import type { Dragged } from './useSurfaceDrag';

interface GizmoDraggedOptions<T> {
  drag: GizmoDrag;
  /** What the handle belongs to, as it is shown. */
  item: T;
  name: string;
  /** What it turns around, in the game's coordinates. */
  center: (item: T) => Vec3;
  show: (item: T | null) => void;
  save: (title: string, edit: (item: T) => T) => Promise<unknown>;
  startSaving: Dragged['startSaving'];
}

/** Moves or turns by a handle of the gizmo. */
export function gizmoDragged<T extends BuildingPose>(
  { drag, item, name, center, show, save, startSaving }: GizmoDraggedOptions<T>,
): Dragged {
  let change: GizmoChange | null = null;
  const apply = (to: T, { offset, degrees }: GizmoChange): T => {
    if (drag.type === 'turn') return rotateAround(to, drag.axis, degrees, center(to));
    const by = flipZ(offset);
    return { ...to, pos: to.pos.map((v, i) => v + by[i]) as Vec3 };
  };
  const title = drag.type === 'turn'
    ? (drag.axis === 'y' ? 'Turned' : 'Tilted')
    : { move: 'Moved', raise: 'Changed the height of' }[drag.type];
  return {
    show: (clientX, clientY) => {
      change = drag.move(clientX, clientY);
      show(apply(item, change));
    },
    save: async () => {
      drag.end();
      const last = change;
      if (last && (last.degrees !== 0 || last.offset.some((v) => v !== 0))) {
        await save(`${title} ${name}`, (before) => apply(before, last));
      }
    },
    cancel: () => {
      drag.end();
      show(null);
    },
    startSaving,
  };
}
