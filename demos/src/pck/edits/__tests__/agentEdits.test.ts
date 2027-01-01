// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createPckAgentTools, type PckAgentPage } from '../../agent-tools';
import { sessionIdFromFileIds } from '../../history/types';
import type { PackageSlot } from '../../usePackageSlots';
import { _resetForTests, clearEdits, loadEdits } from '../store';
import { useEdits } from '../useEdits';

const slot = { pkgId: 1, fileId: 'm.pck|1|0', pckName: 'm.pck', fileList: ['models/a', 'models/b'] } as PackageSlot;
const userStep = { fileId: slot.fileId, path: 'models/b', change: { status: 'deleted' as const } };

beforeEach(() => clearEdits());
afterEach(() => _resetForTests());

function setup() {
  const page = { allowed: true, getFile: vi.fn(async () => new Uint8Array([1])) };
  const onError = vi.fn();
  const { result, rerender } = renderHook(
    ({ fileIds }) => useEdits(fileIds, true, onError), { initialProps: { fileIds: [slot.fileId] } },
  );
  const tools = createPckAgentTools({
    getEdits: () => ({
      api: result.current, allowed: page.allowed, originals: { slots: [slot], getFile: page.getFile },
    }),
  } as unknown as PckAgentPage);
  const call = async (name: string, input = {}) =>
    tools.find((t) => t.name === name)!.execute(input, { signal: new AbortController().signal });
  const titles = () => {
    const { steps, position } = result.current.history;
    return steps.slice(0, position).map((s) => s.title);
  };
  return { page, result, rerender, call, titles };
}

const rename = { title: 'Rename', changes: [{ pkgId: 1, path: 'models/a', action: 'rename', newPath: 'models/c' }] };

it('starts editing, and plans on top of the changes made before in the queue', async () => {
  const { result, call, titles } = setup();
  await act(async () => { await call('change_files', rename); });
  expect(result.current.editing).toBe(true);
  await act(async () => {
    const byUser = result.current.addStep('By user', [userStep]);
    await expect(call('change_files', { title: 'x', changes: [{ pkgId: 1, path: 'models/b', action: 'delete' }] }))
      .rejects.toThrow(/File not found/);
    await byUser;
  });
  expect(titles()).toEqual(['Rename', 'By user']);
});

it('does not undo a step that the user makes at the same time', async () => {
  const { result, call, titles } = setup();
  await act(async () => { await call('change_files', rename); });
  await act(async () => {
    const byUser = result.current.addStep('By user', [userStep]);
    await expect(call('undo_change')).rejects.toThrow(/made by the user: By user/);
    await byUser;
  });
  expect(titles()).toEqual(['Rename', 'By user']);
  await act(async () => { await result.current.goTo(1); });
  await act(async () => { await call('undo_change'); });
  expect(titles()).toEqual([]);
});

it('changes nothing if the user takes the permission back meanwhile', async () => {
  const { page, call, titles } = setup();
  let read = (_: Uint8Array<ArrayBuffer>) => {};
  page.getFile.mockImplementation(() => new Promise((resolve) => { read = resolve; }));
  await act(async () => {
    const changed = call('change_files', rename);
    await waitFor(() => expect(page.getFile).toHaveBeenCalled());
    page.allowed = false;
    read(new Uint8Array());
    await expect(changed).rejects.toThrow(/has not allowed changes/);
  });
  expect(titles()).toEqual([]);
});

it('changes nothing if the package is closed meanwhile', async () => {
  const { page, result, rerender, call } = setup();
  let read = (_: Uint8Array<ArrayBuffer>) => {};
  page.getFile.mockImplementation(() => new Promise((resolve) => { read = resolve; }));
  const changed = expect(call('change_files', rename)).rejects.toThrow(/packages have changed/);
  await waitFor(() => expect(page.getFile).toHaveBeenCalled());
  rerender({ fileIds: [] });
  await act(async () => {
    read(new Uint8Array());
    await changed;
  });
  expect(result.current.editing).toBe(false);
  expect(await loadEdits(sessionIdFromFileIds([slot.fileId]))).toBeNull();
});
