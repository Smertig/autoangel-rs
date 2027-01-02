import { useEffect, useMemo, useState } from 'react';
import { reconnectDelayMs } from '@shared/share/backoff';
import { generateGuestId, subscribeRelayEvents } from '@shared/share/relay';
import type { PackageView } from '@shared/package';
import type { AddableFiles, MapFiles } from './client-files';
import type { Previews } from './previews';
import {
  createRemotePackage, fetchAddableFiles, fetchManifest, remoteMaps, remotePreviews, type ArchivesState, type MapsManifest,
} from './share';

export interface RemoteMaps {
  /** Null until the host has answered. */
  maps: Map<string, MapFiles> | null;
  previews: Previews;
  pkg: PackageView;
  archives: ArchivesState;
  editIds: Record<string, string>;
  /** Null until the host has answered. */
  addable: AddableFiles | null;
  /** Why there is no connection now; it is retried by itself. */
  error: string | null;
}

/** Maps shared by a host, kept up to date while the page is open. */
export function useRemoteMaps(relayUrl: string, roomCode: string, guestName: string | null): RemoteMaps {
  const [guestId] = useState(generateGuestId);
  const room = useMemo(() => ({ relayUrl, roomCode, guestId }), [relayUrl, roomCode, guestId]);
  const [manifest, setManifest] = useState<MapsManifest | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let failures = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let close = () => {};

    function connect() {
      const ctrl = new AbortController();
      let unsubscribe = () => {};
      close = () => {
        ctrl.abort();
        unsubscribe();
      };
      const fail = (e: unknown) => {
        if (ctrl.signal.aborted) return;
        close();
        setError(e instanceof Error ? e.message : String(e));
        timer = setTimeout(connect, reconnectDelayMs(failures++));
      };
      const load = () => {
        fetchManifest(room, ctrl.signal).then((next) => {
          if (ctrl.signal.aborted) return;
          failures = 0;
          setError(null);
          setManifest(next);
        }, fail);
      };
      unsubscribe = subscribeRelayEvents(relayUrl, roomCode, {
        onOpen: load,
        onManifestChanged: load,
        onHostOffline: () => fail(new Error('Host stopped sharing.')),
        // The event stream does not tell the reason; a request does.
        onError: load,
      }, { guestId, guestName });
    }

    connect();
    return () => {
      clearTimeout(timer);
      close();
    };
  }, [room, relayUrl, roomCode, guestId, guestName]);

  // Keep the open map when the host's list arrives again with the same files.
  const mapsKey = manifest && JSON.stringify([manifest.maps, manifest.editIds]);
  const maps = useMemo(
    () => (mapsKey === null ? null : remoteMaps(room, JSON.parse(mapsKey)[0])),
    [room, mapsKey],
  );
  const editIds = useMemo<Record<string, string>>(
    () => (mapsKey === null ? {} : JSON.parse(mapsKey)[1] ?? {}),
    [mapsKey],
  );

  const [listed, setListed] = useState<{ mapsKey: string; files: AddableFiles } | null>(null);
  const archivesReady = manifest?.archives.ready === true;
  const canAsk = error === null && archivesReady && manifest.editIds !== undefined;
  useEffect(() => {
    if (!canAsk || mapsKey === null) return;
    const ctrl = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = (failures: number) => {
      fetchAddableFiles(room, ctrl.signal).then((files) => setListed({ mapsKey, files }), (e) => {
        if (ctrl.signal.aborted) return;
        console.warn('[maps] Could not get the list of models and buildings:', e);
        timer = setTimeout(ask, reconnectDelayMs(failures), failures + 1);
      });
    };
    ask(0);
    return () => {
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [room, mapsKey, canAsk]);
  // It stays while the host is offline, but not when the host opens another folder.
  const addable = archivesReady && listed?.mapsKey === mapsKey ? listed.files : null;

  // A new list means other files, so earlier previews do not apply.
  const previews = useMemo(() => remotePreviews(room), [room, mapsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const pkg = useMemo(() => createRemotePackage(room), [room]);
  return {
    maps, previews, pkg, archives: manifest?.archives ?? { ready: false, error: null }, editIds, addable, error,
  };
}
