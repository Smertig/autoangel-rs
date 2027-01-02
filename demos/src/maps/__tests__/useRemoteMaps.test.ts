// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fetchAddableFiles, fetchManifest, type MapsManifest } from '../share';
import { useRemoteMaps } from '../useRemoteMaps';

let events: { onOpen: () => void; onManifestChanged: () => void; onHostOffline: () => void };
vi.mock('@shared/share/relay', async (original) => ({
  ...await original<object>(),
  subscribeRelayEvents: (_url: string, _code: string, handlers: typeof events) => {
    events = handlers;
    return () => {};
  },
}));
vi.mock('../share', async (original) => ({
  ...await original<object>(), fetchManifest: vi.fn(), fetchAddableFiles: vi.fn(),
}));

const manifest = (editId: string | undefined, ready = true): MapsManifest => ({
  maps: { hill: ['hill.ecwld'] }, editIds: editId === undefined ? undefined : { hill: editId }, archives: { ready, error: null },
});
const FILES = { models: ['models/lion.ecm'], buildings: [] };

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.mocked(fetchAddableFiles).mockReset().mockResolvedValue(FILES);
});
afterEach(() => vi.useRealTimers());

async function connect(first: MapsManifest) {
  vi.mocked(fetchManifest).mockResolvedValue(first);
  const { result } = renderHook(() => useRemoteMaps('https://relay.test', 'ABCDEFGHJ', null));
  await act(async () => events.onOpen());
  return result;
}

it('asks again for the files that can be added', async () => {
  vi.mocked(fetchAddableFiles).mockRejectedValueOnce(new Error('429'));
  const result = await connect(manifest('1'));
  expect(result.current.addable).toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(result.current.addable).toEqual(FILES);
});

it('keeps them while the host is offline, but not for another folder', async () => {
  const result = await connect(manifest('1'));
  const { maps } = result.current;
  await act(async () => events.onHostOffline());
  expect(result.current).toMatchObject({ addable: FILES, error: expect.stringContaining('stopped') });
  expect(result.current.maps).toBe(maps);

  await act(() => vi.advanceTimersByTimeAsync(1000));
  vi.mocked(fetchAddableFiles).mockReturnValue(new Promise(() => {}));
  vi.mocked(fetchManifest).mockResolvedValue(manifest('2'));
  await act(async () => events.onManifestChanged());
  expect(result.current).toMatchObject({ addable: null, editIds: { hill: '2' } });
  expect(result.current.maps).not.toBe(maps);
});

it('does not ask a host with an older page', async () => {
  const result = await connect(manifest(undefined));
  expect(result.current).toMatchObject({ addable: null, editIds: {} });
  expect(fetchAddableFiles).not.toHaveBeenCalled();
});
