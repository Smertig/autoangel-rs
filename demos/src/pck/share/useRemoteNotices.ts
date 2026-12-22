/** Guest-side toasts about what the host changed, plus highlights of newly opened packages. */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useToasts } from '@shared/components/Toasts';
import type { RemoteSlotMeta } from './protocol';
import type { RemoteConnectionState } from './useRemotePackageSlots';

export function diffSlots(
  prev: readonly RemoteSlotMeta[],
  next: readonly RemoteSlotMeta[],
): { opened: RemoteSlotMeta[]; closed: RemoteSlotMeta[] } {
  const prevIds = new Set(prev.map((s) => s.pkgId));
  const nextIds = new Set(next.map((s) => s.pkgId));
  return {
    opened: next.filter((s) => !prevIds.has(s.pkgId)),
    closed: prev.filter((s) => !nextIds.has(s.pkgId)),
  };
}

export function useRemoteNotices(
  packages: RemoteSlotMeta[],
  manifestReceived: boolean,
  connectionState: RemoteConnectionState,
) {
  const { toasts, push, dismiss } = useToasts();
  // Toast id -> package it announced; a package stays highlighted while its toast is visible.
  const [openedToasts, setOpenedToasts] = useState<ReadonlyMap<number, number>>(() => new Map());

  // The first manifest is the initial state, not news.
  const prevPackagesRef = useRef<RemoteSlotMeta[] | null>(null);
  useEffect(() => {
    if (!manifestReceived) return;
    const prev = prevPackagesRef.current;
    prevPackagesRef.current = packages;
    if (!prev) return;
    const { opened, closed } = diffSlots(prev, packages);
    const announced: Array<[number, number]> = [];
    for (const s of opened) {
      const id = push({
        kind: 'success',
        title: `Host opened ${s.pckName}`,
        detail: `${s.fileCount.toLocaleString()} files added`,
      });
      announced.push([id, s.pkgId]);
    }
    for (const s of closed) {
      push({
        kind: 'neutral',
        title: `Host closed ${s.pckName}`,
        detail: 'Its files were removed from the tree',
      });
    }
    if (announced.length > 0) setOpenedToasts((cur) => new Map([...cur, ...announced]));
  }, [packages, manifestReceived, push]);

  const highlighted = useMemo(() => {
    const ids = new Set<number>();
    for (const t of toasts) {
      const pkgId = openedToasts.get(t.id);
      if (pkgId !== undefined) ids.add(pkgId);
    }
    return ids;
  }, [toasts, openedToasts]);

  // Only a guest that was connected before can see the host "reconnect".
  const wasConnectedRef = useRef(false);
  const lostAtRef = useRef<number | null>(null);
  useEffect(() => {
    if (connectionState === 'connected') {
      if (wasConnectedRef.current && lostAtRef.current !== null) {
        const secs = Math.max(1, Math.round((Date.now() - lostAtRef.current) / 1000));
        push({
          kind: 'warning',
          title: 'Host reconnected',
          detail: `Connection restored after ${secs} s`,
        });
      }
      wasConnectedRef.current = true;
      lostAtRef.current = null;
    } else if (connectionState === 'reconnecting') {
      lostAtRef.current ??= Date.now();
    } else {
      lostAtRef.current = null;
    }
  }, [connectionState, push]);

  return { toasts, dismissToast: dismiss, highlighted };
}
