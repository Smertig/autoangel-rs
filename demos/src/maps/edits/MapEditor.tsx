import type { AnimatedModel, Effect } from 'autoangel';
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref, type RefObject } from 'react';
import { HintAction } from '@shared/components/HintAction';
import { EditSteps } from '@shared/edits/EditSteps';
import shared from '@shared/edits/edits.module.css';
import { downloadBlob } from '@shared/util/download';
import { basename } from '@shared/util/path';
import mapStyles from '../components/MapView.module.css';
import type { MapWorld, Selection } from '../map-world';
import { newModelAction } from '../model-actions';
import { EffectCard } from './EffectCard';
import { ModelCard } from './ModelCard';
import { ModelPicker } from './ModelPicker';
import { placeAt } from './placing';
import {
  countChanges, createModel, currentEffects, currentModels, effectName, modelName, newId, type MapHistory,
} from './types';
import type { MapEditsApi } from './useMapEdits';
import { useObjectEditor } from './useObjectEditor';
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
  /** Of the map without the edits. */
  original: { models: readonly AnimatedModel[]; effects: readonly Effect[] };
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
  /** Opens a window that applies a patch file to the game folder; absent if the maps are not the user's own. */
  onChoosePatch?: () => void;
  /** Adds a model of another program. */
  onImport: (files: File[]) => Promise<void>;
  /** Names of the actions of an `.ecm` file. */
  readActions: (path: string) => Promise<string[]>;
  containerRef: RefObject<HTMLElement | null>;
  selection: Selection | null;
  onSelect: (selection: Selection | null) => void;
  onError: (message: string) => void;
  /** A pointer that moved farther than this, in pixels, is dragging. */
  clickDistance: number;
  /** Nothing is to be drawn over the map. */
  clean: boolean;
  ref: Ref<MapEditorHandle>;
}

/** Shows the map with its edits, and the tools to change it, while it is mounted. */
export function MapEditor({
  world, original, name, write, edits, modelFiles, ofHost, onApplyPatch, onChoosePatch, onImport, readActions, containerRef, selection,
  onSelect, onError, clickDistance, clean, ref,
}: MapEditorProps) {
  const { history, add, goTo } = edits;
  const fileName = `${name}.patch`;
  const hasChanges = countChanges(history) > 0;
  /** Path of the model that the next click adds. */
  const [placing, setPlacing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  /** Aborted when the editor is closed. */
  const closedRef = useRef<AbortSignal>(AbortSignal.abort());

  const common = {
    world, containerRef, clickDistance, onError, canDrag: placing === null,
    isUnder: (clientX: number, clientY: number) => {
      const under = world.pickAny(clientX, clientY);
      return under?.kind === selection?.kind && under?.id === selection?.id;
    },
  };
  const models = useObjectEditor<AnimatedModel>({
    ...common,
    objects: useMemo(() => currentModels(original.models, history), [original.models, history]),
    selectedId: selection?.kind === 'model' ? selection.id : null,
    getName: modelName,
    save: (title, id, edit) => add((before) => {
      const model = currentModels(original.models, before).find((m) => m.export_id === id);
      return model ? { title, changes: [{ id, model: edit(model) }] } : null;
    }),
  });
  const effects = useObjectEditor<Effect>({
    ...common,
    objects: useMemo(() => currentEffects(original.effects, history), [original.effects, history]),
    selectedId: selection?.kind === 'effect' ? selection.id : null,
    getName: effectName,
    save: (title, id, edit) => add((before) => {
      const effect = currentEffects(original.effects, before).find((e) => e.export_id === id);
      return effect ? { title, changes: [], effects: [{ id, effect: edit(effect) }] } : null;
    }),
  });
  /** The marker under the pointer. */
  const [hovered, setHovered] = useState<{ id: number; x: number; y: number } | null>(null);
  const hoveredEffect = hovered && effects.shown.find((e) => e.export_id === hovered.id);

  useEffect(() => { world.setModels(models.shown); }, [world, models.shown]);
  useEffect(() => () => world.setModels(original.models), [world, original.models]);
  useEffect(() => { world.setEffects(effects.shown); }, [world, effects.shown]);
  useEffect(() => () => world.setEffects(original.effects), [world, original.effects]);
  useEffect(() => {
    world.showMarkers(!clean);
    return () => world.showMarkers(false);
  }, [world, clean]);
  useEffect(() => {
    const closing = new AbortController();
    closedRef.current = closing.signal;
    return () => closing.abort();
  }, []);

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
    if (added && !closed.aborted) onSelect({ kind: 'model', id });
  }

  useImperativeHandle(ref, () => ({
    click(clientX, clientY) {
      if (placing !== null) {
        place(placing, clientX, clientY).catch((e) => onError(String(e)));
        return true;
      }
      onSelect(world.pickAny(clientX, clientY));
      return true;
    },
    cancel() {
      setPlacing(null);
      return placing !== null;
    },
    isPlacing: () => placing !== null,
  }));

  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  useEffect(() => {
    const container = containerRef.current!;
    const listening = new AbortController();
    const hover = (e: PointerEvent) => {
      const id = e.buttons === 0 ? world.hover(e.pointerType === 'touch' ? null : e) : null;
      setHovered(id === null ? null : { id, x: e.clientX, y: e.clientY });
    };
    for (const type of ['pointermove', 'pointerup', 'pointercancel'] as const) {
      container.addEventListener(type, hover, { signal: listening.signal });
    }
    // What was under the pointer goes away from it.
    const leave = () => {
      world.hover(null);
      setHovered(null);
    };
    for (const type of ['wheel', 'pointerleave']) {
      container.addEventListener(type, leave, { signal: listening.signal, passive: true });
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
            {ofHost ? 'Send it to the host, who can apply it' : 'Apply it in Chrome or Edge'} to the game folder on the{' '}
            <a href="../maps/" target="_blank" rel="noreferrer">start page of the maps</a>.
          </p>
        )}
        {/* The edits would not be shown on the map that the patch changes, as they are for its old files. */}
        {onChoosePatch && !hasChanges && <HintAction question="Have a patch?" action="Apply it" onClick={onChoosePatch} />}
      </section>
      {models.selected && (
        <ModelCard
          key={models.selected.export_id}
          model={models.selected}
          readActions={readActions}
          onPreview={models.show}
          onChange={(title, edit) => void models.change(title, edit)}
          onFrame={() => world.frame(selection!)}
          onClose={() => onSelect(null)}
        />
      )}
      {effects.selected && (
        <EffectCard
          key={effects.selected.export_id}
          effect={effects.selected}
          onPreview={effects.show}
          onChange={(title, edit) => void effects.change(title, edit)}
          onFrame={() => world.frame(selection!)}
          onClose={() => onSelect(null)}
        />
      )}
      {hoveredEffect && !clean && (
        <div className={styles.tooltip} role="tooltip" style={{ left: hovered!.x, top: hovered!.y }}>
          {effectName(hoveredEffect)}
        </div>
      )}
    </>
  );
}
