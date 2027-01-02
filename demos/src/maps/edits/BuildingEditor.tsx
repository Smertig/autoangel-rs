import type { BmdModel } from 'autoangel';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { addStep } from '@shared/edits/history';
import shared from '@shared/edits/edits.module.css';
import { basename } from '@shared/util/path';
import { BuildingCard } from '../components/BuildingCard';
import { buildingPath, flipZ } from '../location';
import type { MapWorld } from '../map-world';
import type { BuildingInfo, EditedBuilding, Vec3 } from '../worker-protocol';
import { describeBuilding } from './agentBuildings';
import { gizmoDragged } from './gizmoDrag';
import { onGround, SurfaceDrag } from './placing';
import { PoseFields } from './PoseFields';
import { buildingChanges, type MapHistory } from './types';
import type { MapEditsApi } from './useMapEdits';
import { usePreview } from './usePreview';
import { useSurfaceDrag } from './useSurfaceDrag';

interface BuildingEditorProps {
  world: MapWorld;
  /** Name of the map. */
  map: string;
  /** The selected building with the edits. */
  building: BuildingInfo;
  /** The same without the edits; undefined for an added one. */
  original: BuildingInfo | undefined;
  edits: Pick<MapEditsApi, 'change'>;
  /** Fails if there is no such model in the archives or it cannot be read. */
  readModel: (path: string) => Promise<BmdModel>;
  /** Fails if the map cannot be written with these edits. */
  check: (history: MapHistory) => Promise<void>;
  containerRef: RefObject<HTMLElement | null>;
  clickDistance: number;
  /** Whether the pointer is not used for something else. */
  canDrag: () => boolean;
  onClose: () => void;
  onError: (message: string) => void;
}

/** The selected building, which can be dragged, turned, raised and deleted. */
export function BuildingEditor({
  world, map, building, original, edits, readModel, check, containerRef, clickDistance, canDrag, onClose, onError,
}: BuildingEditorProps) {
  const { id } = building;
  const name = basename(buildingPath(map, building));
  const { preview, show, startSaving } = usePreview<EditedBuilding>();
  /** `original` with what only its model tells. */
  const [described, setDescribed] = useState<EditedBuilding | null>(null);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  useEffect(() => {
    if (!original) return;
    let current = true;
    describeBuilding(map, original, readModel).then(
      (result) => { if (current) setDescribed(result); },
      (e) => { if (current) onErrorRef.current(`${name}: ${e instanceof Error ? e.message : String(e)}`); },
    );
    return () => { current = false; };
  }, [map, original, readModel, name]);

  /** As it is after the last step. */
  const saved = building.edited ?? described;
  const shown = preview ?? saved;

  useEffect(() => { world.previewBuilding(id, preview); }, [world, id, preview]);
  useEffect(() => () => world.previewBuilding(id, null), [world, id]);

  /** `edit` gets the building as it is after the steps before this one. */
  async function save(title: string, edit: (building: EditedBuilding) => EditedBuilding) {
    await edits.change(async (history) => {
      const changed = buildingChanges(history).get(id);
      const before = changed === undefined ? described : changed;
      // It was deleted or its step was undone.
      if (!before) return history;
      return step(history, title, edit(before));
    });
  }

  async function step(history: MapHistory, title: string, next: EditedBuilding | null): Promise<MapHistory> {
    const result = addStep(history, { at: Date.now(), title, changes: [], buildings: [{ id, building: next }] });
    await check(result);
    return result;
  }

  function change(title: string, edit: (building: EditedBuilding) => EditedBuilding) {
    const stop = startSaving();
    save(title, edit).catch((e) => onError(e instanceof Error ? e.message : String(e))).finally(stop);
  }

  function remove() {
    edits.change((history) => step(history, `Deleted ${name}`, null))
      .catch((e) => onError(e instanceof Error ? e.message : String(e)));
  }

  /** It turns around it rather than its origin, which may be far away. In the game's coordinates. */
  const middle = (building: EditedBuilding): Vec3 => {
    const at = world.middleAt(id, building);
    return at ? flipZ(at) : building.pos;
  };

  useSurfaceDrag({ world, containerRef, clickDistance, onError }, (e) => {
    if (!shown || !canDrag()) return null;
    const gizmo = world.grabGizmo(e);
    if (gizmo && gizmo !== 'middle') {
      return gizmoDragged({ drag: gizmo, item: shown, name, center: middle, show, save, startSaving });
    }
    if (!gizmo) {
      if (world.pick(e.clientX, e.clientY) !== id) return null;
      // A click selects the model in front of the building.
      if (world.pickModel(e.clientX, e.clientY) !== null) return null;
    }
    const [x, , z] = middle(shown);
    const { pos } = shown;
    const moveTo = (at: Vec3): Vec3 => {
      const [newX, y, newZ] = flipZ(at);
      return [pos[0] + newX - x, y, pos[2] + newZ - z];
    };
    const drag = new SurfaceDrag(onGround(world), flipZ([x, pos[1], z]), e.clientX, e.clientY);
    return {
      show: (clientX, clientY) => {
        const at = drag.move(clientX, clientY);
        show(at && { ...shown, pos: moveTo(at) });
      },
      save: async () => {
        const at = await drag.drop();
        if (at) await save(`Moved ${name}`, (before) => ({ ...before, pos: moveTo(at) }));
      },
      cancel: () => show(null),
      startSaving,
    };
  });

  return (
    <BuildingCard
      name={name}
      path={buildingPath(map, building)}
      building={shown ? { ...building, pos: flipZ(shown.pos) } : building}
      onFrame={() => world.frame(id)}
      onClose={onClose}
      fields={shown && <PoseFields name={name} item={shown} center={middle} onPreview={show} onChange={change} />}
      hint={shown && 'Drag the building over the map, or use its arrows and rings.'}
      actions={<button className={`${shared.button} ${shared.danger}`} onClick={remove}>Delete</button>}
    />
  );
}
