import type { GizmoChange, GizmoDrag } from '../gizmo';
import { flipZ } from '../location';
import type { BuildingPose, Vec3 } from '../worker-protocol';
import { heading, turnTo } from './types';
import type { Dragged } from './useSurfaceDrag';

interface GizmoDraggedOptions<T> {
  drag: GizmoDrag;
  /** What the handle belongs to, as it is shown. */
  item: T;
  name: string;
  turn?: (item: T, degrees: number) => T;
  show: (item: T | null) => void;
  save: (title: string, edit: (item: T) => T) => Promise<unknown>;
  startSaving: Dragged['startSaving'];
}

/** Moves or turns by a handle of the gizmo. */
export function gizmoDragged<T extends BuildingPose>(
  { drag, item, name, turn = turnTo, show, save, startSaving }: GizmoDraggedOptions<T>,
): Dragged {
  let change: GizmoChange | null = null;
  const apply = (to: T, { offset, degrees }: GizmoChange): T => {
    if (degrees !== 0) return turn(to, heading(to) + degrees);
    const by = flipZ(offset);
    return { ...to, pos: to.pos.map((v, i) => v + by[i]) as Vec3 };
  };
  const title = { move: 'Moved', raise: 'Changed the height of', turn: 'Turned' }[drag.type];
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
