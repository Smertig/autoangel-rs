import { useMemo, type RefObject } from 'react';
import { flipZ } from '../location';
import type { MapWorld } from '../map-world';
import type { BuildingPose } from '../worker-protocol';
import { gizmoDragged } from './gizmoDrag';
import { SurfaceDrag } from './placing';
import { usePreview } from './usePreview';
import { useSurfaceDrag } from './useSurfaceDrag';

interface ObjectEditorOptions<T> {
  world: MapWorld;
  containerRef: RefObject<HTMLElement | null>;
  clickDistance: number;
  onError: (message: string) => void;
  /** As the last step left them. */
  objects: readonly T[];
  selectedId: number | null;
  getName: (object: T) => string;
  /** Whether the pointer is not used for something else. */
  canDrag: boolean;
  /** Whether the selected one is under a point of the page, with nothing else to select before it. */
  isUnder: (id: number, clientX: number, clientY: number) => boolean;
  /** Adds a step. `edit` gets the object as it is after the steps before this one. */
  save: (title: string, id: number, edit: (object: T) => T | null) => Promise<unknown>;
}

/** Changes the selected one of the objects that the map keeps whole, unlike buildings, and drags it. */
export function useObjectEditor<T extends BuildingPose & { export_id: number }>({
  world, containerRef, clickDistance, onError, objects, selectedId, getName, canDrag, isUnder, save,
}: ObjectEditorOptions<T>) {
  /** The selected object while it is being changed. */
  const { preview, show, startSaving } = usePreview<T>();
  const shown = useMemo(
    () => (preview ? objects.map((o) => (o.export_id === preview.export_id ? preview : o)) : objects),
    [objects, preview],
  );
  const selected = shown.find(({ export_id }) => export_id === selectedId) ?? null;

  useSurfaceDrag({ world, containerRef, clickDistance, onError }, (e) => {
    if (!selected || !canDrag) return null;
    const name = getName(selected);
    const saveSelected = (title: string, edit: (object: T) => T) => save(title, selected.export_id, edit);
    const gizmo = world.grabGizmo(e);
    if (gizmo && gizmo !== 'middle') {
      return gizmoDragged({ drag: gizmo, item: selected, name, center: ({ pos }) => pos, show, save: saveSelected, startSaving });
    }
    if (!gizmo && !isUnder(selected.export_id, e.clientX, e.clientY)) return null;
    const drag = new SurfaceDrag(world, flipZ(selected.pos), e.clientX, e.clientY);
    return {
      show: (clientX, clientY) => {
        const at = drag.move(clientX, clientY);
        show(at && { ...selected, pos: flipZ(at) });
      },
      save: async () => {
        const at = await drag.drop();
        if (at) await saveSelected(`Moved ${name}`, (object) => ({ ...object, pos: flipZ(at) }));
      },
      cancel: () => show(null),
      startSaving,
    };
  });

  return {
    /** `objects` with what is being changed. */
    shown,
    selected,
    show,
    change: async (title: string, edit: (object: T) => T | null) => {
      const stop = startSaving();
      await save(title, selectedId!, edit);
      stop();
    },
  };
}
