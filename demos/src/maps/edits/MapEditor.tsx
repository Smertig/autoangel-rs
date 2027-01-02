import type { AnimatedModel } from 'autoangel';
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref, type RefObject } from 'react';
import { EditSteps } from '@shared/edits/EditSteps';
import shared from '@shared/edits/edits.module.css';
import { downloadBlob } from '@shared/util/download';
import { basename } from '@shared/util/path';
import mapStyles from '../components/MapView.module.css';
import { flipZ } from '../location';
import type { MapWorld } from '../map-world';
import { newModelAction } from '../model-actions';
import { gizmoDragged } from './gizmoDrag';
import { ModelCard } from './ModelCard';
import { ModelPicker } from './ModelPicker';
import { placeAt, SurfaceDrag } from './placing';
import { countChanges, createModel, currentModels, modelName, newId, type MapHistory } from './types';
import type { MapEditsApi } from './useMapEdits';
import { usePreview } from './usePreview';
import { useSurfaceDrag } from './useSurfaceDrag';
import styles from './edits.module.css';

export interface MapEditorHandle {
  /** A click on the map; returns whether it was meant for the editor. */
  click(clientX: number, clientY: number): boolean;
  /** Returns whether there was something to stop. */
  cancel(): boolean;
  /** Whether the next click places a model. */
  isPlacing(): boolean;
}

interface MapEditorProps {
  world: MapWorld;
  original: readonly AnimatedModel[];
  /** Of the map. */
  name: string;
  /** Makes a patch with the edits. */
  write: (history: MapHistory) => Promise<Blob>;
  edits: MapEditsApi;
  /** `.ecm` files of the client. */
  modelFiles: readonly string[];
  /** The map is not the user's own, so somebody else has to apply the patch. */
  ofHost: boolean;
  /** Opens a window that applies a patch to the game folder; absent if this page cannot. */
  onApplyPatch?: (patch: File) => Promise<void>;
  /** Adds a model of another program. */
  onImport: (files: File[]) => Promise<void>;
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
  world, original, name, write, edits, modelFiles, ofHost, onApplyPatch, onImport, readActions, containerRef, selectedId, onSelect, onError,
  clickDistance, ref,
}: MapEditorProps) {
  const { history, add, goTo } = edits;
  const fileName = `${name}.patch`;
  const hasChanges = countChanges(history) > 0;
  /** Path of the model that the next click adds. */
  const [placing, setPlacing] = useState<string | null>(null);
  /** The selected model while it is being changed. */
  const { preview, show, startSaving } = usePreview<AnimatedModel>();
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

  /** `edit` gets the model as it is after the steps before this one. */
  async function change(title: string, id: number, edit: (model: AnimatedModel) => AnimatedModel | null) {
    const stop = startSaving();
    await save(title, id, edit);
    stop();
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
      id = newId(before);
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
    isPlacing: () => placing !== null,
  }));

  useSurfaceDrag({ world, containerRef, clickDistance, onError }, (e) => {
    if (!selected || placing !== null) return null;
    const name = modelName(selected);
    const saveSelected = (title: string, edit: (model: AnimatedModel) => AnimatedModel) =>
      save(title, selected.export_id, edit);
    const gizmo = world.grabGizmo(e);
    if (gizmo && gizmo !== 'middle') {
      return gizmoDragged({ drag: gizmo, item: selected, name, center: ({ pos }) => pos, show, save: saveSelected, startSaving });
    }
    if (!gizmo && world.pickModel(e.clientX, e.clientY) !== selected.export_id) return null;
    const drag = new SurfaceDrag(world, flipZ(selected.pos), e.clientX, e.clientY);
    return {
      show: (clientX, clientY) => {
        const at = drag.move(clientX, clientY);
        show(at && { ...selected, pos: flipZ(at) });
      },
      save: async () => {
        const at = await drag.drop();
        if (at) await saveSelected(`Moved ${name}`, (model) => ({ ...model, pos: flipZ(at) }));
      },
      cancel: () => show(null),
      startSaving,
    };
  });

  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  // Of a model or a building.
  useEffect(() => {
    const container = containerRef.current!;
    const listening = new AbortController();
    const hover = (e: PointerEvent) => { if (e.buttons === 0) world.hoverGizmo(e.pointerType === 'touch' ? null : e); };
    for (const type of ['pointermove', 'pointerup', 'pointercancel'] as const) {
      container.addEventListener(type, hover, { signal: listening.signal });
    }
    return () => listening.abort();
  }, [world, containerRef]);
  const gizmoShown = placing === null;
  useEffect(() => {
    world.showGizmo(gizmoShown).catch((e) => onErrorRef.current(String(e)));
    return () => void world.showGizmo(false);
  }, [world, gizmoShown]);

  useEffect(() => {
    const container = containerRef.current!;
    container.style.cursor = placing === null ? '' : 'crosshair';
    return () => { container.style.cursor = ''; };
  }, [containerRef, placing]);

  async function apply(patch: File) {
    // No window over whatever the user has gone to.
    if (!closedRef.current.aborted) await onApplyPatch!(patch);
  }

  async function makePatch(use: (patch: File) => unknown) {
    setSaving(true);
    try {
      await use(new File([await write(history)], fileName));
    } catch (e) {
      onError(`${fileName}: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <section className={`${mapStyles.panel} ${styles.editor}`} data-testid="map-editor">
        {placing === null ? (
          <>
            <ModelPicker paths={modelFiles} onPick={setPlacing} />
            <label className={styles.import}>
              Import .fbx or .obj{'\u2026'}
              <input
                type="file"
                multiple
                data-testid="import-model"
                onChange={(e) => {
                  const files = [...e.target.files!];
                  // The same file may be chosen again after it has changed.
                  e.target.value = '';
                  if (files.length > 0) void onImport(files);
                }}
              />
            </label>
          </>
        ) : (
          <div className={styles.placing}>
            <span>Click the map to place <b>{basename(placing)}</b></span>
            <button className={`${shared.button} ${shared.small}`} onClick={() => setPlacing(null)}>Cancel</button>
          </div>
        )}
        <EditSteps history={history} original="Original map" onGoTo={goTo} />
        <div className={styles.patch}>
          {onApplyPatch && (
            <button
              className={`${shared.button} ${shared.primary}`}
              disabled={saving || !hasChanges}
              onClick={() => void makePatch(apply)}
            >
              Apply to the game folder{'\u2026'}
            </button>
          )}
          <button
            className={`${shared.button} ${onApplyPatch ? styles.secondary : shared.primary}`}
            disabled={saving || !hasChanges}
            onClick={() => void makePatch((patch) => downloadBlob(patch, fileName))}
          >
            Download {fileName}
          </button>
        </div>
        {hasChanges && !onApplyPatch && (
          <p className={styles.patchHint}>
            {ofHost ? 'Send it to the host, who can apply it' : 'Apply it'} to the game folder on the start page of the{' '}
            <a href="../pck/" target="_blank" rel="noreferrer">PCK viewer</a>.
          </p>
        )}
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
