import { useCallback, useEffect, useMemo, useState } from 'react';
import type { MapLocation } from '../location';
import { addSession, clearSessions, deleteSession, listSessions, updateSession, type Session } from './store';

/** Tabs may show different folders, and each returns to its own when it is reloaded. */
const TAB_KEY = 'maps:session';

export interface SessionsApi {
  /** The last used first. */
  sessions: Session[];
  loading: boolean;
  /** The one to continue in this tab. */
  last: Session | null;
  /** Remember an opened folder, to continue with it in this tab. Returns the ID of its session, if it has one. */
  open: (folder: FileSystemDirectoryHandle, maps: number) => Promise<string | null>;
  /** The maps now shown are not from a folder that can be remembered. */
  leave: () => void;
  /** Remember what a session shows. */
  saveLocation: (id: string, location: MapLocation) => void;
  rename: (session: Session, name: string) => void;
  remove: (id: string) => void;
  clear: () => void;
}

async function findSession(folder: FileSystemDirectoryHandle): Promise<Session | null> {
  for (const session of await listSessions()) {
    if (await session.folder.isSameEntry(folder)) return session;
  }
  return null;
}

/** The history only helps to open folders, so the page works without it. */
const warn = (e: unknown) => console.warn('[maps] History failed:', e);

export function useSessions(): SessionsApi {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(() => listSessions().then(setSessions).catch(warn), []);
  useEffect(() => { void reload().finally(() => setLoading(false)); }, [reload]);

  const actions = useMemo(() => {
    const apply = (change: Promise<void>) => void change.catch(warn).then(reload);
    return {
      open: async (folder: FileSystemDirectoryHandle, maps: number) => {
        let id: string | null = null;
        try {
          const known = await findSession(folder);
          id = known?.id ?? crypto.randomUUID();
          const lastUsedAt = Date.now();
          if (known) await updateSession(id, { maps, lastUsedAt });
          else await addSession({ id, folder, name: folder.name, maps, lastUsedAt, location: null });
          sessionStorage.setItem(TAB_KEY, id);
        } catch (e) {
          warn(e);
        }
        await reload();
        return id;
      },
      leave: () => sessionStorage.removeItem(TAB_KEY),
      saveLocation: (id: string, location: MapLocation) => apply(updateSession(id, { location })),
      rename: ({ id, folder }: Session, name: string) => apply(updateSession(id, { name: name.trim() || folder.name })),
      remove: (id: string) => apply(deleteSession(id)),
      clear: () => apply(clearSessions()),
    };
  }, [reload]);

  const tabId = sessionStorage.getItem(TAB_KEY);
  const last = sessions.find((s) => s.id === tabId) ?? sessions[0] ?? null;
  return { sessions, loading, last, ...actions };
}
