import type { AnimatedModel } from 'autoangel';
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref, type RefObject } from 'react';
import { EditSteps } from '@shared/edits/EditSteps';
import shared from '@shared/edits/edits.module.css';
import { downloadBlob } from '@shared/util/download';
import { basename } from '@shared/util/path';
import { resolveCDN } from '../../cdn';
import { initWasm } from '../../wasm';
import mapStyles from '../components/MapView.module.css';
import { flipZ } from '../location';
import type { MapWorld } from '../map-world';
import { newModelAction } from '../model-actions';
import { ModelCard } from './ModelCard';
import { ModelPicker } from './ModelPicker';
import { placeAt, SurfaceDrag } from './placing';
import { countChanges, createModel, currentModels, modelName, modelsToWrite, newModelId } from './types';
import type { MapEditsApi } from './useMapEdits';
import styles from './edits.module.css';

export interface MapEditorHandle {
  /** A click on the map; returns whether it was meant for the editor. */
  click(clientX: number, clientY: number): boolean;
  /** Returns whether there was something to stop. */
  cancel(): boolean;
}

interface MapEditorProps {
  world: MapWorld;
  original: readonly AnimatedModel[];
  file: File;
  edits: MapEditsApi;
  /** `.ecm` files of the client. */
  modelFiles: readonly string[];
  /** Names of the actions of an `.ecm` file. */
  readActions: (path: string) => Promise<string[]>;
  containerRef: RefObject<HTMLElement | null>;
  selectedId: number | null;
  onSelect: (id: number | null) => void;
  onError: (message: string) => void;
  /** A pointer that moved farther than this, in pixels, is dragging. */
  clickDistance: number;
  ref: Ref<MapEditorHandle>;
}

/** Shows the map with its edits, and the tools to change it, while it is mounted. */
export function MapEditor({
  world, original, file, edits, modelFiles, readActions, containerRef, selectedId, onSelect, onError, clickDistance, ref,
}: MapEditorProps) {
  const { history, add, goTo } = edits;
  /** Path of the model that the next click adds. */
  const [placing, setPlacing] = useState<string | null>(null);
  /** The selected model while it is being changed. */
  const [preview, setPreview] = useState<AnimatedModel | null>(null);
  const previewRef = useRef(preview);
  const [saving, setSaving] = useState(false);
  /** Aborted when the editor is closed. */
  const closedRef = useRef<AbortSignal>(AbortSignal.abort());

  const models = useMemo(() => currentModels(original, history), [original, history]);
  const shown = useMemo(
    () => (preview ? models.map((m) => (m.export_id === preview.export_id ? preview : m)) : models),
    [models, preview],
  );
  const selected = shown.find((m) => m.export_id === selectedId) ?? null;

  useEffect(() => { world.setModels(shown); }, [world, shown]);
  useEffect(() => () => world.setModels(original), [world, original]);
  useEffect(() => {
    const closing = new AbortController();
    closedRef.current = closing.signal;
    return () => closing.abort();
  }, []);

  function show(model: AnimatedModel | null) {
    previewRef.current = model;
    setPreview(model);
  }

  /** Stop showing `preview`, unless the user is already changing something further. */
  function endPreview(preview: AnimatedModel | null) {
    if (previewRef.current === preview) show(null);
  }

  /** `edit` gets the model as it is after the steps before this one. */
  async function change(title: string, id: number, edit: (model: AnimatedModel) => AnimatedModel | null) {
    const shownNow = previewRef.current;
    await save(title, id, edit);
    endPreview(shownNow);
  }

  function save(title: string, id: number, edit: (model: AnimatedModel) => AnimatedModel | null) {
    return add((before) => {
      const model = currentModels(original, before).find((m) => m.export_id === id);
      return model ? { title, changes: [{ id, model: edit(model) }] } : null;
    });
  }

  async function place(path: string, clientX: number, clientY: number) {
    const { eye } = world.camera.view;
    const closed = closedRef.current;
    setPlacing(null);
    const at = await placeAt(world, clientX, clientY);
    if (!at) {
      setPlacing(path);
      return;
    }
    const action = newModelAction(await readActions(path));
    let id = 0;
    const added = await add((before) => {
      id = newModelId(before);
      return { title: `Added ${basename(path)}`, changes: [{ id, model: createModel(id, path, action, at, eye) }] };
    });
    if (added && !closed.aborted) onSelect(id);
  }

  useImperativeHandle(ref, () => ({
    click(clientX, clientY) {
      if (placing !== null) {
        place(placing, clientX, clientY).catch((e) => onError(String(e)));
        return true;
      }
      const id = world.pickModel(clientX, clientY);
      if (id !== null) onSelect(id);
      return id !== null;
    },
    cancel() {
      setPlacing(null);
      return placing !== null;
    },
  }));

  const grab = (e: PointerEvent) => {
    if (e.button !== 0 || !e.isPrimary || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (!selected || placing !== null || world.pickModel(e.clientX, e.clientY) !== selected.export_id) return;
    // The camera stays where it is.
    e.stopPropagation();
    world.camera.interrupt();
    const container = containerRef.current!;
    const drag = new SurfaceDrag(world, flipZ(selected.pos), e.clientX, e.clientY);
    let dragging = false;
    const listeners = new AbortController();
    const options = { signal: AbortSignal.any([listeners.signal, closedRef.current]) };
    container.setPointerCapture(e.pointerId);
    container.addEventListener('pointermove', (move) => {
      if (move.pointerId !== e.pointerId) return;
      dragging ||= Math.hypot(move.clientX - e.clientX, move.clientY - e.clientY) > clickDistance;
      if (!dragging) return;
      const at = drag.move(move.clientX, move.clientY);
      show(at && { ...selected, pos: flipZ(at) });
    }, options);
    const drop = async () => {
      const at = await drag.drop();
      if (at) await save(`Moved ${modelName(selected)}`, selected.export_id, (model) => ({ ...model, pos: flipZ(at) }));
    };
    container.addEventListener('pointerup', (up) => {
      if (up.pointerId !== e.pointerId) return;
      listeners.abort();
      const dropped = previewRef.current;
      drop().catch((error) => onError(String(error))).finally(() => endPreview(dropped));
    }, options);
    // Without `pointerup` before it, the browser has taken the pointer away.
    container.addEventListener('lostpointercapture', (lost) => {
      if (lost.pointerId !== e.pointerId) return;
      listeners.abort();
      show(null);
    }, options);
  };
  const grabRef = useRef(grab);
  grabRef.current = grab;
  useEffect(() => {
    const container = containerRef.current!;
    const down = (e: PointerEvent) => grabRef.current(e);
    // Before the canvas, where the camera starts to move.
    container.addEventListener('pointerdown', down, true);
    return () => container.removeEventListener('pointerdown', down, true);
  }, [containerRef]);

  useEffect(() => {
    const container = containerRef.current!;
    container.style.cursor = placing === null ? '' : 'crosshair';
    return () => { container.style.cursor = ''; };
  }, [containerRef, placing]);

  async function download() {
    setSaving(true);
    try {
      const [wasm, data] = await Promise.all([initWasm(resolveCDN()), file.arrayBuffer()]);
      const edited = wasm.replaceAnimatedModels(new Uint8Array(data), modelsToWrite(models));
      downloadBlob(new Blob([edited as Uint8Array<ArrayBuffer>]), file.name);
    } catch (e) {
      onError(`${file.name}: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <section className={`${mapStyles.panel} ${styles.editor}`} data-testid="map-editor">
        {placing === null ? (
          <ModelPicker paths={modelFiles} onPick={setPlacing} />
        ) : (
          <div className={styles.placing}>
            <span>Click the map to place <b>{basename(placing)}</b></span>
            <button className={`${shared.button} ${shared.small}`} onClick={() => setPlacing(null)}>Cancel</button>
          </div>
        )}
        <EditSteps history={history} original="Original map" onGoTo={goTo} />
        <button
          className={`${shared.button} ${shared.primary} ${styles.download}`}
          disabled={saving || countChanges(history) === 0}
          title="Put it into the folder of the map instead of the original one"
          onClick={() => void download()}
        >
          Download {file.name}
        </button>
      </section>
      {selected && (
        <ModelCard
          key={selected.export_id}
          model={selected}
          readActions={readActions}
          onPreview={show}
          onChange={(title, edit) => void change(title, selected.export_id, edit)}
          onFrame={() => world.frameModel(selected.export_id)}
          onClose={() => onSelect(null)}
        />
      )}
    </>
  );
}
