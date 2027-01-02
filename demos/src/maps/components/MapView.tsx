import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react';
import { EditToggle } from '@shared/edits/EditToggle';
import type { PackageView } from '@shared/package';
import { formatSize } from '@shared/util/files';
import { basename } from '@shared/util/path';
import type { ShownMap } from '../agent-tools';
import type { CallWorker } from '../App';
import { resolveCDN } from '../../cdn';
import { initWasm } from '../../wasm';
import type { AddableFiles, MapFiles } from '../client-files';
import { BuildingEditor } from '../edits/BuildingEditor';
import { addedFiles, withAddedFiles } from '../edits/files';
import { MapEditor, type MapEditorHandle } from '../edits/MapEditor';
import { countChanges, currentBuildings, currentModels, type MapHistory } from '../edits/types';
import { useMapEdits } from '../edits/useMapEdits';
import { editFiles, writeEdits, type MapToWrite } from '../edits/write';
import { importBuilding } from '../import/import-building';
import { useModelImport } from '../import/useModelImport';
import { buildingPath, flipZ, formatLocation, type MapLocation } from '../location';
import type { CameraView } from '../map-camera';
import { MapWorld, type Selection } from '../map-world';
import { readActionNames } from '../model-actions';
import type { Previews } from '../previews';
import type { ArchivesState } from '../share';
import { useTheme } from '../useTheme';
import type { BuildingInfo, LoadProgress, MapOverview } from '../worker-protocol';
import { BuildingCard } from './BuildingCard';
import { BuildingSearch } from './BuildingSearch';
import { LoadingRelief } from './LoadingRelief';
import { Plan, type PlanHandle } from './Plan';
import styles from './MapView.module.css';

const OVERVIEW_CELLS = 1024;
/** A pointer that moved farther than this was dragging, not clicking. */
const CLICK_DISTANCE = 5;
const URL_DELAY_MS = 250;
const MOVE_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ShiftLeft', 'ShiftRight',
]);
const HELP = [
  ['Drag', 'Pull the map'],
  ['Right drag, two fingers', 'Turn around the point'],
  ['Wheel, pinch', 'Zoom to the point'],
  ['W A S D', 'Fly'],
  ['Q E', 'Down, up'],
  ['Shift', 'Faster'],
  ['F', 'Frame the building'],
  ['Home', 'Back to the start'],
  ['/', 'Find a building'],
  ['H', 'Hide the panels'],
];

const building = (id: number | null): Selection | null => (id === null ? null : { kind: 'building', id });

/** Archives with the buildings and trees. */
export interface Archives extends ArchivesState {
  pkg: PackageView;
}

interface MapViewProps {
  location: MapLocation;
  files: MapFiles;
  archives: Archives;
  previews: Previews;
  /** What the edits are kept by; null if the map cannot be edited. */
  editId: string | null;
  /** Null while it is loading. */
  addable: AddableFiles | null;
  call: CallWorker;
  /** See `MapEditor`. */
  onApplyPatch?: (patch: File) => Promise<void>;
  onChoosePatch?: () => void;
  /** The host of shared maps is not reachable now. */
  connectionError: string | null;
  /** Something failed that does not prevent using the map. */
  onWarning: (message: string) => void;
  /** The camera stopped at another place or another building was selected. */
  onMove?: (location: MapLocation) => void;
  ref: Ref<MapViewHandle>;
}

/** What tools for agents need from the view. */
export interface MapViewHandle {
  /** Null while the map is opening; throws when it cannot be opened. */
  getShownMap(): ShownMap | null;
}

export function MapView({
  location, files, archives: clientArchives, previews, editId, addable, call, onApplyPatch, onChoosePatch, connectionError,
  onWarning, onMove, ref,
}: MapViewProps) {
  const name = location.map;
  const theme = useTheme();
  const canvasRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<HTMLSpanElement>(null);
  const heightRef = useRef<HTMLInputElement>(null);
  const planRef = useRef<PlanHandle>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<MapEditorHandle>(null);
  const pointerRef = useRef<{ x: number; y: number } | null>(null);

  const [map, setMap] = useState<MapOverview | null>(null);
  /** Grows as the relief and water of `map` load. */
  const [revision, setRevision] = useState(0);
  const [world, setWorld] = useState<MapWorld | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<LoadProgress | null>(null);
  /** What is loading around the camera, for the status line; empty when nothing. */
  const [streaming, setStreaming] = useState('');
  /** Size of the map's files and of what was read from archives. */
  const [loadedBytes, setLoadedBytes] = useState(0);
  const mapBytesRef = useRef(0);
  const [buildingsShown, setBuildingsShown] = useState(false);
  const buildingsShownRef = useRef(buildingsShown);
  buildingsShownRef.current = buildingsShown;
  /** Anything but a building only while editing. */
  const [selection, setSelection] = useState<Selection | null>(null);
  const selectedId = selection?.kind === 'building' ? selection.id : null;
  const selectedModelId = selection?.kind === 'model' ? selection.id : null;
  const [helpOpen, setHelpOpen] = useState(false);
  const [clean, setClean] = useState(false);
  const [night, setNight] = useState(false);
  const [nightLoading, setNightLoading] = useState(false);
  const [collidersShown, setCollidersShown] = useState(false);

  const edits = useMapEdits(editId, onWarning);
  const added = useMemo(() => addedFiles(edits.history), [edits.history]);
  const addedRef = useRef(added);
  addedRef.current = added;
  /** With the files of imported models. */
  const archives = useMemo<Archives>(
    () => ({ ...clientArchives, pkg: withAddedFiles(clientArchives.pkg, () => addedRef.current) }),
    [clientArchives],
  );
  /** As they are shown. */
  const buildings = useMemo(
    () => (map && edits.editing ? currentBuildings(map.buildings, edits.history) : map?.buildings ?? []),
    [map, edits.editing, edits.history],
  );
  useEffect(() => { if (map) world?.setBuildings(buildings); }, [world, map, buildings]);
  const buildingsById = useMemo(() => new Map<number, BuildingInfo>(buildings.map((b) => [b.id, b])), [buildings]);
  const selected = selectedId === null ? null : buildingsById.get(selectedId) ?? null;
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;

  /** What the edits are applied to; null while it cannot be edited. */
  const original = useMemo<MapToWrite | null>(
    () => map && addable && {
      name,
      ecwld: files.get(`${name}.ecwld`)!,
      ecbsd: files.get(`${name}.ecbsd`)!,
      models: map.models,
      effects: map.effects,
      buildings: map.buildings,
      pkg: clientArchives.pkg,
      buildingFiles: addable.buildings,
    },
    [map, name, files, clientArchives, addable],
  );
  const readBuilding = useCallback(async (path: string) => {
    const [wasm, data] = await Promise.all([initWasm(resolveCDN()), archives.pkg.read(path)]);
    if (!data) throw new Error(`The archives have no ${path}.`);
    return wasm.parseBmd(data);
  }, [archives]);
  const readActions = useCallback(
    async (path: string) => readActionNames(await initWasm(resolveCDN()), archives.pkg, path),
    [archives],
  );

  const urlTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** The address of the last frame. */
  const urlRef = useRef('');
  function writeUrl(view: CameraView, id: number | null) {
    clearTimeout(urlTimer.current);
    const shown = { map: name, view, id: id ?? undefined };
    history.replaceState(history.state, '', formatLocation(shown));
    onMove?.(shown);
  }

  // Runs up to once per frame, so it updates the page directly.
  function handleFrame(current: MapWorld) {
    const { view } = current.camera;
    const [x, y, z] = flipZ(view.eye).map((v) => v.toFixed(1));
    cameraRef.current!.textContent = `X ${x}  Y ${y}  Z ${z}`;
    planRef.current?.setView(view);
    if (heightRef.current) heightRef.current.value = String(current.camera.elevation);

    const id = selectedIdRef.current;
    setStreaming(
      Object.entries(current.pending)
        .filter(([, count]) => count > 0)
        .map(([what, count]) => `${what} ${count}`)
        .join(' · '),
    );
    setLoadedBytes(mapBytesRef.current + current.archivesLoaded);
    setNightLoading(current.nightLoading);
    // Frames are also drawn while the camera stands still, as when textures appear.
    const url = formatLocation({ map: name, view, id: id ?? undefined });
    if (url !== urlRef.current) {
      urlRef.current = url;
      clearTimeout(urlTimer.current);
      urlTimer.current = setTimeout(() => writeUrl(current.camera.view, selectedIdRef.current), URL_DELAY_MS);
    }
  }
  const handleFrameRef = useRef(handleFrame);
  handleFrameRef.current = handleFrame;

  useEffect(() => {
    let active = true;
    let created: MapWorld | null = null;
    let started = false;
    const showProgress = (next: LoadProgress) => {
      if (active && !started) setProgress(next);
      countBytes(next);
    };
    const fail = (e: unknown) => { if (active) setError(e instanceof Error ? e.message : String(e)); };
    const countBytes = ({ bytes }: LoadProgress) => { if (active) mapBytesRef.current = bytes; };
    (async () => {
      const [wasm, overview] = await Promise.all([
        initWasm(resolveCDN()),
        call<MapOverview>({ type: 'open', name, files, maxCells: OVERVIEW_CELLS }, [], showProgress),
      ]);
      if (!active) return;
      const next = await MapWorld.create({
        container: canvasRef.current!,
        wasm,
        name,
        map: overview,
        start: location,
        source: {
          relief: (row, col) => call({ type: 'relief', row, col }, [], showProgress),
          water: () => call({ type: 'water' }, [], countBytes),
          terrainBlock: (row, col) => call({ type: 'terrainBlock', row, col }, [], countBytes),
          ground: (row, col) => call({ type: 'ground', row, col }, [], countBytes),
          lights: (row, col) => call({ type: 'lights', row, col }, [], countBytes),
          grass: (row, col) => call({ type: 'grass', row, col }, [], countBytes),
          mergeBuildings: (models) =>
            call({ type: 'buildings', models }, [...new Set(models.map((m) => m.data.buffer as ArrayBuffer))]),
          readHulls: (models) =>
            call({ type: 'hulls', models }, [...new Set(models.map((m) => m.data.buffer as ArrayBuffer))]),
          growTree: (data) => call({ type: 'tree', data }, [data.buffer as ArrayBuffer]),
        },
        theme,
        onFrame: () => { if (started) handleFrameRef.current(created!); },
        onStart: () => {
          started = true;
          setMap(overview);
          setWorld(created);
        },
        onRelief: () => setRevision((r) => r + 1),
        onError: fail,
      });
      if (!active) {
        next.dispose();
        return;
      }
      created = next;
    })().catch(fail);
    return () => {
      active = false;
      clearTimeout(urlTimer.current);
      urlRef.current = '';
      created?.dispose();
      setWorld(null);
      setBuildingsShown(false);
    };
  }, [name, files, call]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { world?.setTheme(theme); }, [world, theme]);
  useEffect(() => { world?.setNight(Number(night)); }, [world, night]);
  useEffect(() => { world?.showColliders(collidersShown); }, [world, collidersShown]);
  useEffect(() => {
    world?.select(clean ? null : selection);
  }, [world, clean, selection]);

  useEffect(() => {
    if (!world || !archives.ready) return;
    world.showArchives(archives.pkg).then(
      () => setBuildingsShown(true),
      (e) => setError(e instanceof Error ? e.message : String(e)),
    );
  }, [world, archives]);

  // The address the page was opened with, or one entered later.
  useEffect(() => {
    if (!world) return;
    const id = location.id ?? null;
    setSelection(building(id));
    if (location.view) world.camera.setView(location.view);
    else if (id !== null) world.frame({ kind: 'building', id });
  }, [world, location]);

  const check = async (history: MapHistory) => { await editFiles(await initWasm(resolveCDN()), original!, history); };
  const write = async (history: MapHistory) => writeEdits(await initWasm(resolveCDN()), original!, history);

  function select(next: Selection | null) {
    setSelection(next);
    if (world) {
      const id = next?.kind === 'building' ? next.id : null;
      selectedIdRef.current = id;
      writeUrl(world.camera.view, id);
    }
  }

  const { dragOver, importing, importModel, dropProps } = useModelImport({
    world: original && edits.ready ? world : null, containerRef: canvasRef, edits, check,
    takesPatches: onChoosePatch !== undefined, onImported: (id) => select(building(id)), onWarning,
  });

  function show(id: number) {
    select(building(id));
    world!.frame({ kind: 'building', id });
  }

  useImperativeHandle(ref, () => ({
    getShownMap() {
      if (!map || !world) {
        if (error) throw new Error(error);
        return null;
      }
      return {
        buildings,
        selectedId,
        getView: () => world.camera.view,
        setView: (view) => world.camera.setView(view),
        showBuilding: show,
        getBounds: (id) => world.bounds(id),
        getGroundHeight: (x, z) => world.groundHeight(x, z),
        models: edits.editing ? currentModels(map.models, edits.history) : map.models,
        selectedModelId,
        getModelBounds: (id) => world.modelBounds(id),
        edits: edits.ready && original && addable ? {
          api: edits, original, modelFiles: addable.models, readActions, buildingFiles: addable.buildings, readBuilding,
          importBuilding: async (files) => importBuilding(files, await initWasm(resolveCDN())), check,
        } : null,
        isBusy: () =>
          !buildingsShownRef.current || world.camera.active || Object.values(world.pending).some((count) => count > 0),
        container: canvasRef.current!,
      };
    },
  }));

  const handleKey = (e: KeyboardEvent) => {
    if (!world || (e.target as HTMLElement).matches('input, textarea, select')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (MOVE_KEYS.has(e.code)) world.camera.setKey(e.code, true);
    else if (e.code === 'KeyF' && selection) world.frame(selection);
    else if (e.code === 'Home') world.camera.flyTo(world.home());
    else if (e.code === 'KeyH') setClean((c) => !c);
    else if (e.key === 'Escape') {
      if (clean) setClean(false);
      else if (helpOpen) setHelpOpen(false);
      else if (!editorRef.current?.cancel()) select(null);
    } else if (e.key === '/' || e.code === 'Slash') {
      e.preventDefault();
      setClean(false);
      searchRef.current?.focus();
    }
  };
  const handleKeyRef = useRef(handleKey);
  handleKeyRef.current = handleKey;

  useEffect(() => {
    if (!world) return;
    const down = (e: KeyboardEvent) => handleKeyRef.current(e);
    const up = (e: KeyboardEvent) => { if (MOVE_KEYS.has(e.code)) world.camera.setKey(e.code, false); };
    const release = () => world.camera.releaseKeys();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', release);
    };
  }, [world]);

  const notice = error ?? connectionError ?? archives.error;
  const state = error ? 'error' : !world ? 'loading' : archives.error ? 'partial' : 'ready';
  const loaded = formatSize(loadedBytes);
  let status = `${loaded} loaded`;
  if (!world) status = 'Opening the map…';
  else if (!archives.ready) status = `Loading archives · ${loaded}`;
  else if (streaming) status = `Loading ${streaming} · ${loaded}`;

  return (
    <main
      className={styles.view}
      data-state={state}
      data-settled={(buildingsShown && !streaming) || undefined}
      data-clean={clean || undefined}
      data-selected={selected !== null || (selection !== null && selection.kind !== 'building') || undefined}
      {...dropProps}
    >
      <div
        ref={canvasRef}
        className={styles.canvas}
        data-testid="map-canvas"
        onPointerDown={(e) => {
          pointerRef.current = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
        }}
        onPointerMove={(e) => {
          const start = pointerRef.current;
          if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > CLICK_DISTANCE) pointerRef.current = null;
        }}
        onPointerCancel={() => { pointerRef.current = null; }}
        onPointerUp={(e) => {
          if (pointerRef.current && world && !editorRef.current?.click(e.clientX, e.clientY)) {
            select(building(world.pick(e.clientX, e.clientY)));
          }
          pointerRef.current = null;
        }}
      />

      <div className={`${styles.panel} ${styles.title}`}>
        <a href={formatLocation(null)}>‹ Maps</a>
        <h1>{name}</h1>
        {world && original && edits.ready && (
          <EditToggle
            editing={edits.editing}
            onChange={(editing) => {
              edits.setEditing(editing);
              select(building(selectedId));
            }}
            changed={countChanges(edits.history)}
            title="Add, move and delete animated models, move and delete buildings and effects. The files of the game are not changed."
          />
        )}
      </div>

      {(dragOver || importing) && (
        <div className={`${styles.panel} ${styles.importing}`} role="status">
          {importing ? 'Importing the model…'
            : `Drop an .fbx or .obj model with its textures${onChoosePatch ? ', or a .patch' : ''}`}
        </div>
      )}

      {!world && !error && (
        <div className={styles.opening}><LoadingRelief progress={progress} /></div>
      )}

      {map && world && (
        <>
          <BuildingSearch
            inputRef={searchRef}
            buildings={buildings}
            onSelect={show}
          />
          <Plan
            ref={planRef}
            name={name}
            map={map}
            revision={revision}
            previews={previews}
            view={world.camera.view}
            onJump={(x, z) => world.camera.jumpTo(x, z)}
          />
          <div className={styles.tools}>
            <label className={`${styles.panel} ${styles.height}`} title="Camera height (Q, E)">
              <input
                ref={heightRef}
                type="range"
                min="0"
                max="1"
                step="any"
                defaultValue={world.camera.elevation}
                aria-label="Camera height"
                onChange={(e) => world.camera.setElevation(e.target.valueAsNumber)}
                // The keys fly again.
                onPointerUp={(e) => e.currentTarget.blur()}
              />
            </label>
            <div className={`${styles.panel} ${styles.time}`} role="group" aria-label="Time on the map">
              <button aria-pressed={!night} onClick={() => setNight(false)}>Day</button>
              <button aria-pressed={night} aria-busy={nightLoading} onClick={() => setNight(true)}>Night</button>
            </div>
            <button
              className={`${styles.panel} ${styles.toggle}`}
              title="Show what characters collide with"
              aria-pressed={collidersShown}
              onClick={() => setCollidersShown(!collidersShown)}
            >
              Colliders
            </button>
            <button
              className={styles.panel}
              title="Back to the start (Home)"
              data-testid="map-home"
              onClick={() => world.camera.flyTo(world.home())}
            >
              ⌂
            </button>
            <button
              className={styles.panel}
              title="Controls"
              aria-expanded={helpOpen}
              onClick={() => setHelpOpen(!helpOpen)}
            >
              ?
            </button>
          </div>
        </>
      )}
      {helpOpen && (
        <dl className={`${styles.panel} ${styles.help}`}>
          {HELP.map(([key, action]) => <div key={key}><dt>{key}</dt><dd>{action}</dd></div>)}
        </dl>
      )}
      {map && world && edits.editing && original && addable && (
        <MapEditor
          ref={editorRef}
          world={world}
          original={original}
          name={name}
          write={write}
          edits={edits}
          modelFiles={addable.models}
          ofHost={typeof original.ecwld === 'string'}
          onApplyPatch={onApplyPatch}
          onChoosePatch={onChoosePatch}
          onImport={importModel}
          readActions={readActions}
          containerRef={canvasRef}
          selection={selection}
          onSelect={select}
          onError={onWarning}
          clickDistance={CLICK_DISTANCE}
          clean={clean}
        />
      )}
      {selected && world && map && edits.editing && original && (
        <BuildingEditor
          key={selected.id}
          world={world}
          map={name}
          building={selected}
          original={map.buildings.find((b) => b.id === selected.id)}
          edits={edits}
          readModel={readBuilding}
          check={check}
          containerRef={canvasRef}
          clickDistance={CLICK_DISTANCE}
          canDrag={() => !editorRef.current?.isPlacing()}
          onClose={() => select(null)}
          onError={onWarning}
        />
      )}
      {selected && world && !edits.editing && (
        <BuildingCard
          name={basename(selected.path.replace(/\\/g, '/'))}
          path={buildingPath(name, selected)}
          building={selected}
          onFrame={() => world.frame(selection!)}
          onClose={() => select(null)}
        />
      )}

      <footer className={styles.status} data-busy={(world && (!archives.ready || streaming !== '')) || undefined}>
        <span ref={cameraRef} className={styles.camera} />
        {notice && <span className={styles.notice} role="alert">{notice}</span>}
        {!error && (
          <span className={styles.progress}>
            {map && <span className={styles.count}>{buildings.length.toLocaleString('en')} buildings · </span>}
            {status}
          </span>
        )}
      </footer>
    </main>
  );
}
