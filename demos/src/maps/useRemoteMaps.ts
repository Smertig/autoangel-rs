import { useEffect, useMemo, useState } from 'react';
import { reconnectDelayMs } from '@shared/share/backoff';
import { generateGuestId, subscribeRelayEvents } from '@shared/share/relay';
import type { PackageView } from '@shared/package';
import type { MapFiles } from './client-files';
import type { LoadPreview } from './previews';
import {
  createRemotePackage, fetchManifest, remoteMaps, remotePreviews, type ArchivesState, type MapsManifest,
} from './share';

export interface RemoteMaps {
  /** Null until the host has answered. */
  maps: Map<string, MapFiles> | null;
  loadPreview: LoadPreview;
  pkg: PackageView;
  archives: ArchivesState;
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

  // Keep the open map when the host's list arrives again unchanged.
  const mapsKey = manifest && JSON.stringify(manifest.maps);
  const maps = useMemo(
    () => (mapsKey === null ? null : remoteMaps(room, JSON.parse(mapsKey))),
    [room, mapsKey],
  );
  // A new list means other files, so earlier previews do not apply.
  const loadPreview = useMemo(() => remotePreviews(room), [room, mapsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const pkg = useMemo(() => createRemotePackage(room), [room]);
  return { maps, loadPreview, pkg, archives: manifest?.archives ?? { ready: false, error: null }, error };
}
