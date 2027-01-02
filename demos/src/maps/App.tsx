import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AgentButton } from '@shared/agent/AgentButton';
import { NavBar } from '@shared/components/NavBar';
import { ToastStack, useToasts } from '@shared/components/Toasts';
import { useWorker } from '@shared/hooks/useWorker';
import { useWorkerInit } from '@shared/hooks/useWorkerInit';
import { parseGuestNameFromHash, parseShareCodeFromHash } from '@shared/share/hash';
import { RELAY_BASE_URL } from '@shared/share/relay';
import { SharePanel } from '@shared/share/SharePanel';
import { useShareHost } from '@shared/share/useShareHost';
import { resolveCDN } from '../cdn';
import { ClientPatchDialog } from '../pck/edits/ClientPatchDialog';
import { usePackageSlots } from '../pck/usePackageSlots';
import { usePackageView } from '../pck/usePackageView';
import type { AutoangelModule } from '../types/autoangel';
import { initWasm } from '../wasm';
import { createMapsAgentTools } from './agent-tools';
import {
  findAddableFiles, findClientFiles, readClientFolder, type AddableFiles, type ClientFiles, type MapFiles,
} from './client-files';
import { Gallery, isReadByPage } from './components/Gallery';
import { LoadingRelief } from './components/LoadingRelief';
import { MapView, type Archives, type MapViewHandle } from './components/MapView';
import { mapFileId, sharedMapId } from './edits/store';
import { formatLocation, parseLocation } from './location';
import { drawnPreviews, type Previews } from './previews';
import { createMapsRelayHandler, type ArchivesState } from './share';
import { useRemoteMaps } from './useRemoteMaps';
import type { LoadProgress, WorkerRequest } from './worker-protocol';
import styles from './App.module.css';

const cdn = resolveCDN();

export type CallWorker = <T>(
  request: WorkerRequest,
  transfer?: Transferable[],
  onProgress?: (progress: LoadProgress) => void,
) => Promise<T>;

function useHash(): string {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const read = () => setHash(window.location.hash);
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  return hash;
}

interface AtlasProps {
  hash: string;
  call: CallWorker;
  maps: Map<string, MapFiles>;
  previews: Previews;
  archives: Archives;
  /** What the edits of a map are kept by; null if it cannot be edited. */
  getEditId: (map: string) => string | null;
  /** Null while it is loading. */
  addable: AddableFiles | null;
  error: string | null;
  /** See `MapEditor`. */
  onApplyPatch?: (patch: File) => Promise<void>;
  /** This and `share` are absent when the maps are not the user's own. */
  onChangeFolder?: () => void;
  reading?: LoadProgress | null;
  share?: ReactNode;
}

/** The list of maps, or the one that the address names. */
function Atlas({
  hash, call, maps, previews, archives, getEditId, addable, error, onApplyPatch, onChangeFolder, reading, share,
}: AtlasProps) {
  const location = useMemo(() => parseLocation(hash), [hash]);
  const files = location && maps.get(location.map);

  const { toasts, push: pushToast, dismiss: dismissToast } = useToasts();
  const warn = useCallback((title: string) => pushToast({ kind: 'warning', title }), [pushToast]);
  const viewRef = useRef<MapViewHandle>(null);
  const [agentMayEdit, setAgentMayEdit] = useState(false);
  const currentRef = useRef({ maps, shownName: location?.map, agentMayEdit });
  currentRef.current = { maps, shownName: location?.map, agentMayEdit };
  const agentTools = useMemo(() => {
    // The page follows the address a little later.
    const getOpenMap = () => {
      const name = parseLocation(window.location.hash)?.map;
      return name !== undefined && currentRef.current.maps.has(name) ? name : null;
    };
    return createMapsAgentTools({
      getMaps: () => [...currentRef.current.maps.keys()],
      getOpenMap,
      openMap: (map) => { window.location.hash = formatLocation({ map }); },
      getShownMap: () =>
        (currentRef.current.shownName === getOpenMap() && viewRef.current?.getShownMap()) || null,
      mayEdit: () => currentRef.current.agentMayEdit,
    });
  }, []);

  return (
    <>
      {location && files ? (
        <MapView
          key={location.map}
          ref={viewRef}
          location={location}
          files={files}
          archives={archives}
          previews={previews}
          editId={getEditId(location.map)}
          addable={addable}
          call={call}
          onApplyPatch={onApplyPatch}
          connectionError={error}
          onWarning={warn}
        />
      ) : (
        <Gallery
          maps={[...maps.keys()]}
          loadPreview={previews.load}
          onChangeFolder={onChangeFolder}
          reading={reading}
          error={error ?? (location ? `There is no map “${location.map}” here.` : null)}
        />
      )}
      <div className={styles.actions} data-over-map={files ? true : undefined}>
        <AgentButton
          tools={agentTools}
          abilities="open maps, find buildings and models, move the camera and take screenshots"
          changes={{ allowed: agentMayEdit, onAllow: setAgentMayEdit }}
          onError={warn}
        />
        {share}
      </div>
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

function missingArchives({ packages }: ClientFiles): string | null {
  const stems = new Set(packages.map((p) => p.stem.toLowerCase()));
  if (!stems.has('litmodels')) return 'Buildings unavailable · litmodels.pck missing';
  if (!stems.has('building') && !stems.has('buildings')) return 'Textures unavailable · building.pck missing';
  if (!stems.has('textures')) return 'Ground textures unavailable · textures.pck missing';
  if (!stems.has('trees')) return 'Trees unavailable · trees.pck missing';
  if (!stems.has('grasses')) return 'Grass unavailable · grasses.pck missing';
  if (!stems.has('gfx')) return 'Effects unavailable · gfx.pck missing';
  if (!stems.has('models')) return 'Animated models unavailable · models.pck missing';
  return null;
}

/** Maps from a folder on this device. */
function LocalMaps({ hash, call }: { hash: string; call: CallWorker }) {
  const [client, setClient] = useState<ClientFiles | null>(null);
  const [folderError, setFolderError] = useState<string | null>(null);
  /** The fraction is known only when the page itself reads the folder, and not the browser. */
  const [reading, setReading] = useState<LoadProgress | null>(null);
  const [archivesState, setArchivesState] = useState<ArchivesState>({ ready: false, error: null });
  /** The patch that the user is applying to the game folder. */
  const [patching, setPatching] = useState<{ patch: File; wasm: AutoangelModule } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { slots, loadPackages, removeSlot, getFile } = usePackageSlots(cdn);
  const { pkg } = usePackageView(slots, slots[0]?.pkgId ?? null, getFile);
  const archives = useMemo<Archives>(() => ({ pkg, ...archivesState }), [pkg, archivesState]);

  const addable = useMemo(() => (archivesState.ready ? findAddableFiles(pkg) : null), [pkg, archivesState]);

  const sharedRef = useRef({ client, archives: archivesState });
  sharedRef.current = { client, archives: archivesState };
  const previews = useMemo(() => drawnPreviews(client?.maps ?? new Map(), call), [client, call]);
  const handler = useMemo(
    () => createMapsRelayHandler(() => sharedRef.current, pkg, previews.load),
    [pkg, previews],
  );
  const share = useShareHost({ relayUrl: RELAY_BASE_URL, handler });
  useEffect(() => {
    if (share.status === 'active') share.notifyManifestChanged();
  }, [share.status, share.notifyManifestChanged, client, archivesState]);

  const slotsRef = useRef(slots);
  slotsRef.current = slots;

  async function openFolder(find: () => ClientFiles | Promise<ClientFiles>) {
    let found: ClientFiles;
    try {
      found = await find();
      if (found.maps.size === 0) throw new Error('No maps here. Choose the folder that contains maps/.');
    } catch (e) {
      setFolderError(e instanceof Error ? e.message : String(e));
      return;
    } finally {
      setReading(null);
    }
    setFolderError(null);
    slotsRef.current.forEach((slot) => removeSlot(slot.pkgId));
    setClient(found);
    setArchivesState({ ready: false, error: null });
    let error = missingArchives(found);
    try {
      await loadPackages(found.packages, null);
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
    setArchivesState({ ready: true, error });
  }

  async function readFolder(folder: FileSystemDirectoryHandle) {
    setFolderError(null);
    setReading({ step: 'Reading the folder…', fraction: 0, bytes: 0 });
    await openFolder(() => readClientFolder(folder, (done, maps) =>
      setReading({ step: `Reading maps · ${done} of ${maps}`, fraction: done / maps, bytes: 0 })));
  }

  /** Chrome does not let pages read some folders this way, such as those in Program Files. */
  const canReadFolder = typeof window.showDirectoryPicker === 'function';
  /** Once chosen, the input stays: its late answer must not replace a folder opened the other way. */
  const usesInput = useRef(!canReadFolder);
  // The browser lists all files of the folder before it tells the page about the choice, which takes
  // seconds on a hard disk. Nothing tells when the picker closes, so this starts when it opens.
  // The buttons must keep working meanwhile: Firefox fires no event if its confirmation is declined.
  const chooseByInput = () => {
    usesInput.current = true;
    inputRef.current!.click();
    setReading({ step: 'Reading the folder…', fraction: null, bytes: 0 });
  };
  const chooseFolder = async () => {
    if (usesInput.current) {
      chooseByInput();
      return;
    }
    let folder: FileSystemDirectoryHandle;
    try {
      folder = await window.showDirectoryPicker!({ id: 'client' });
    } catch (e) {
      const isCancelled = e instanceof DOMException && e.name === 'AbortError';
      if (!isCancelled) setFolderError(e instanceof Error ? e.message : String(e));
      return;
    }
    await readFolder(folder);
  };
  const showPatch = async (patch: File) => setPatching({ patch, wasm: await initWasm(cdn) });
  /** The browser no longer reads the files that were open, as they have changed. */
  const openPatched = (folder: FileSystemDirectoryHandle) => {
    setClient(null);
    // The map opens where the camera is now: the page does not notice how its view changes the address.
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    void readFolder(folder);
  };
  useEffect(() => {
    const input = inputRef.current!;
    const stop = () => setReading(null);
    // React has no `onCancel` for inputs.
    input.addEventListener('cancel', stop);
    return () => input.removeEventListener('cancel', stop);
  }, []);
  const opened = parseLocation(hash)?.map;

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        {...{ webkitdirectory: '' }}
        hidden
        data-testid="maps-folder"
        onChange={(e) => {
          const chosen = [...(e.target.files ?? [])];
          e.target.value = '';
          setReading(null);
          if (chosen.length === 0) return;
          void openFolder(() => findClientFiles(chosen));
        }}
      />
      {client ? (
        <Atlas
          hash={hash}
          call={call}
          maps={client.maps}
          previews={previews}
          archives={archives}
          getEditId={(map) => mapFileId(map, client.maps.get(map)!)}
          addable={addable}
          error={folderError}
          onApplyPatch={canReadFolder ? showPatch : undefined}
          onChangeFolder={chooseFolder}
          reading={reading}
          share={
            <SharePanel
              share={share}
              what="maps and archives"
              sharedItems={[`${client.maps.size} maps`, ...slots.map((s) => s.pckName)]}
            />
          }
        />
      ) : (
        <main className={styles.empty}>
          <h1>World atlas</h1>
          <button className={styles.primary} onClick={chooseFolder} disabled={isReadByPage(reading)}>
            {opened ? `Open element to resume ${opened}` : 'Open element folder'}
          </button>
          {reading && <LoadingRelief progress={reading} showPercent={false} />}
          <p>Files stay on this device. Choose the folder containing maps/ and .pck files.</p>
          {canReadFolder && !reading && (
            <button className={styles.link} onClick={chooseByInput}>Folder doesn’t open?</button>
          )}
          {folderError && <p className={styles.error} role="alert">{folderError}</p>}
        </main>
      )}
      {patching && (
        <ClientPatchDialog
          cdn={cdn}
          wasm={patching.wasm}
          keys={null}
          patch={patching.patch}
          onApplied={openPatched}
          onClose={() => setPatching(null)}
        />
      )}
    </>
  );
}

/** Maps from the browser of someone who shares them. */
function RemoteMapsPage({ hash, call, relayUrl, roomCode }: {
  hash: string;
  call: CallWorker;
  relayUrl: string;
  roomCode: string;
}) {
  // Only the invite link has the name; addresses of maps do not.
  const [guestName] = useState(() => parseGuestNameFromHash(hash));
  const { maps, previews, pkg, archives: state, editIds, addable, error } = useRemoteMaps(relayUrl, roomCode, guestName);
  const { ready, error: archivesError } = state;
  const archives = useMemo<Archives>(
    () => ({ pkg, ready, error: archivesError }),
    [pkg, ready, archivesError],
  );
  if (maps && maps.size > 0) {
    return (
      <Atlas
        hash={hash}
        call={call}
        maps={maps}
        previews={previews}
        archives={archives}
        getEditId={(map) => (editIds[map] ? sharedMapId(editIds[map]) : null)}
        addable={addable}
        error={error && `${error} Reconnecting…`}
      />
    );
  }
  return (
    <main className={styles.empty}>
      <h1>World atlas</h1>
      {maps
        ? <p>The host has not opened a folder yet.</p>
        : <LoadingRelief progress={{ step: 'Connecting to the host', fraction: null, bytes: 0 }} />}
      {error && <p className={styles.error} role="alert">{error} Reconnecting…</p>}
    </main>
  );
}

export function App() {
  const hash = useHash();
  const roomCode = parseShareCodeFromHash(hash);

  const worker = useWorker(() => new Worker(new URL('./map-worker.ts', import.meta.url), { type: 'module' }));
  useWorkerInit(worker, cdn);
  const workerCall = useRef(worker.call);
  workerCall.current = worker.call;
  const call = useCallback<CallWorker>(
    async (request, transfer, onProgress) => {
      const reply = await workerCall.current({ ...request }, transfer, {
        onProgress: ({ progress }: { progress: LoadProgress }) => onProgress?.(progress),
      });
      return reply.result;
    },
    [],
  );

  return (
    <>
      <NavBar active="maps" />
      {roomCode && RELAY_BASE_URL ? (
        <RemoteMapsPage key={roomCode} hash={hash} call={call} relayUrl={RELAY_BASE_URL} roomCode={roomCode} />
      ) : (
        <LocalMaps hash={hash} call={call} />
      )}
    </>
  );
}
