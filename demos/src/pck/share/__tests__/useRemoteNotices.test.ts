// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { buildTree } from '@shared/components/FileTree';
import type { PackageSlot } from '../../usePackageSlots';
import type { RemoteConnectionState } from '../useRemotePackageSlots';
import { useRemoteNotices } from '../useRemoteNotices';

function slot(pkgId: number, pckName: string, fileCount = 2): PackageSlot {
  const fileList = Array.from({ length: fileCount }, (_, i) => `f${i}`);
  return {
    pkgId,
    stem: pckName.replace('.pck', ''),
    colorIndex: 0,
    color: '#000',
    fileList,
    tree: buildTree(fileList),
    version: 1,
    fileCount,
    pckName,
    pckSize: 1,
    fileId: `id${pkgId}`,
  };
}

interface Props {
  slots: PackageSlot[];
  received: boolean;
  state: RemoteConnectionState;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const titles = (r: { current: ReturnType<typeof useRemoteNotices> }) =>
  r.current.toasts.map((t) => `${t.title} | ${t.detail}`);

describe('useRemoteNotices', () => {
  it('announces packages the host opens or closes after the first manifest', () => {
    const models = slot(1, 'models.pck');
    const gfx = slot(2, 'gfx.pck', 2431);
    const { result, rerender } = renderHook(
      (p: Props) => useRemoteNotices(p.slots, p.received, p.state),
      { initialProps: { slots: [], received: false, state: 'connecting' } },
    );
    rerender({ slots: [models], received: true, state: 'connected' });
    expect(result.current.toasts).toEqual([]);

    rerender({ slots: [models, gfx], received: true, state: 'connected' });
    expect(titles(result)).toEqual(['Host opened gfx.pck | 2,431 files added']);
    expect([...result.current.highlighted]).toEqual([2]);

    rerender({ slots: [gfx], received: true, state: 'connected' });
    expect(titles(result)[1]).toBe('Host closed models.pck | Its files were removed from the tree');

    // The highlight follows the toast, not a separate timer.
    const openedToast = result.current.toasts[0].id;
    act(() => vi.advanceTimersByTime(60_000));
    expect([...result.current.highlighted]).toEqual([2]);
    act(() => result.current.dismissToast(openedToast));
    expect(result.current.highlighted.size).toBe(0);
  });

  it('drops the highlight when the toast is pushed out by newer ones', () => {
    const base = [slot(1, 'a.pck')];
    const { result, rerender } = renderHook(
      (p: Props) => useRemoteNotices(p.slots, p.received, p.state),
      { initialProps: { slots: base, received: true, state: 'connected' } },
    );
    rerender({ slots: [...base, slot(2, 'b.pck')], received: true, state: 'connected' });
    expect([...result.current.highlighted]).toEqual([2]);
    rerender({
      slots: [slot(3, 'c.pck'), slot(4, 'd.pck'), slot(5, 'e.pck'), slot(6, 'f.pck')],
      received: true,
      state: 'connected',
    });
    // 4 "opened" + 2 "closed" toasts; only the newest 4 survive: e, f and both "closed".
    expect([...result.current.highlighted].sort()).toEqual([5, 6]);
  });

  it('does not call the first successful connection a reconnect', () => {
    const { result, rerender } = renderHook(
      (p: Props) => useRemoteNotices(p.slots, p.received, p.state),
      { initialProps: { slots: [], received: false, state: 'connecting' } },
    );
    rerender({ slots: [], received: false, state: 'reconnecting' });
    rerender({ slots: [], received: true, state: 'connected' });
    expect(result.current.toasts).toEqual([]);
  });

  it('announces when the host comes back after a reconnect', () => {
    const { result, rerender } = renderHook(
      (p: Props) => useRemoteNotices(p.slots, p.received, p.state),
      { initialProps: { slots: [], received: true, state: 'connected' } },
    );
    rerender({ slots: [], received: true, state: 'reconnecting' });
    act(() => vi.advanceTimersByTime(14_000));
    rerender({ slots: [], received: true, state: 'connected' });
    expect(titles(result)).toEqual(['Host reconnected | Connection restored after 14 s']);
  });
});
