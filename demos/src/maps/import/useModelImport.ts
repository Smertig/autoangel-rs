import { useEffect, useRef, useState, type DragEvent, type RefObject } from 'react';
import { addStep } from '@shared/edits/history';
import { resolveCDN } from '../../cdn';
import { initWasm } from '../../wasm';
import { onGround, placeAt } from '../edits/placing';
import { createBuilding, newId, type MapHistory } from '../edits/types';
import type { MapEditsApi } from '../edits/useMapEdits';
import { flipZ } from '../location';
import type { MapWorld } from '../map-world';
import { findPatch } from '../usePatchDrop';
import { importBuilding } from './import-building';

interface ModelImportOptions {
  /** Null while the map cannot be edited. */
  world: MapWorld | null;
  containerRef: RefObject<HTMLElement | null>;
  edits: Pick<MapEditsApi, 'change'>;
  /** Fails if the map cannot be written with these edits. */
  check: (history: MapHistory) => Promise<void>;
  /** The page takes dropped patches itself, see `usePatchDrop`. */
  takesPatches: boolean;
  onImported: (id: number) => void;
  onWarning: (message: string) => void;
}

/** Adds `.fbx` and `.obj` models to the map as buildings, also when they are dropped on it. */
export function useModelImport({ world, containerRef, edits, check, takesPatches, onImported, onWarning }: ModelImportOptions) {
  const [dragOver, setDragOver] = useState(false);
  const [importing, setImporting] = useState(false);
  const closedRef = useRef<AbortSignal>(AbortSignal.abort());
  useEffect(() => {
    const closing = new AbortController();
    closedRef.current = closing.signal;
    return () => closing.abort();
  }, []);

  /** Puts the model where the page was pointed at, or in the middle of the view. */
  async function importModel(files: File[], point?: { clientX: number; clientY: number }) {
    const closed = closedRef.current;
    const { left, top, width, height } = containerRef.current!.getBoundingClientRect();
    const { clientX, clientY } = point ?? { clientX: left + width / 2, clientY: top + height / 2 };
    const place = placeAt(onGround(world!), clientX, clientY);
    setImporting(true);
    try {
      const at = await place;
      if (!at) throw new Error('There is no ground there.');
      const building = await importBuilding(files, await initWasm(resolveCDN()));
      let id = 0;
      await edits.change(async (history) => {
        id = newId(history);
        const next = addStep(history, {
          at: Date.now(),
          title: `Imported ${building.name}`,
          changes: [],
          buildings: [{ id, building: createBuilding(building.path, flipZ(at)) }],
          files: building.files,
        });
        await check(next);
        // All of this took time, in which the user may have left the map.
        closed.throwIfAborted();
        return next;
      }, true);
      onImported(id);
      if (building.missing.length > 0) {
        onWarning(`${building.name} is imported without ${building.missing.join(', ')}: add these files together with it.`);
      }
    } catch (e) {
      if (!closed.aborted) onWarning(`Import: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setImporting(false);
    }
  }

  const dropProps = {
    onDragOver: (e: DragEvent) => {
      if (!world || !e.dataTransfer.types.includes('Files')) return;
      e.preventDefault();
      setDragOver(true);
    },
    onDragLeave: (e: DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(false); },
    onDrop: (e: DragEvent) => {
      setDragOver(false);
      if (!world || (takesPatches && findPatch(e.dataTransfer.files))) return;
      e.preventDefault();
      void importModel([...e.dataTransfer.files], { clientX: e.clientX, clientY: e.clientY });
    },
  };
  return { dragOver, importing, importModel, dropProps };
}
