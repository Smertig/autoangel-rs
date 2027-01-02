// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { addStep } from '@shared/edits/history';
import { loadEdits, mapFileId, saveEdits, sharedMapId } from '../store';
import { useMapEdits } from '../useMapEdits';

const fileOf = (name: string) => new File(['x'], name, { lastModified: 1 });
const ECBSD = fileOf('shared.ecbsd');
const idOf = (name: string, ecbsd = ECBSD) =>
  mapFileId('m', new Map([['m.ecwld', fileOf(name)], ['m.ecbsd', ecbsd]]))!;
const step = (title: string) => () => ({ title, changes: [{ id: 5, model: null }] });

async function open(id: string | null, onError = vi.fn()) {
  const hook = renderHook(({ id }) => useMapEdits(id, onError), { initialProps: { id } });
  if (id) await waitFor(() => expect(hook.result.current.ready).toBe(true));
  return { ...hook, onError };
}

describe('useMapEdits', () => {
  it('keeps the steps of each map', async () => {
    const first = await open(idOf('a.ecwld'));
    await act(async () => {
      // Each one starts from the result of the previous one.
      await Promise.all(['one', 'two', 'three'].map((title) => first.result.current.add(step(title))));
      await first.result.current.goTo(1);
      await first.result.current.add(step('four'));
    });
    first.unmount();

    const again = await open(idOf('a.ecwld'));
    expect(again.result.current.history.steps.map(({ title }) => title)).toEqual(['one', 'four']);
    expect(again.result.current.editing).toBe(false);
    act(() => again.result.current.setEditing(true));
    again.rerender({ id: idOf('b.ecwld') });
    await waitFor(() => expect(again.result.current).toMatchObject({ ready: true, editing: false }));
    expect(again.result.current.history.steps).toEqual([]);
  });

  it('starts anew once the edits are applied, also to the .ecbsd alone', async () => {
    const before = await open(idOf('f.ecwld'));
    await act(async () => { await before.result.current.add(step('moved')); });
    const applied = new File(['y'], ECBSD.name, { lastModified: 2 });
    expect((await open(idOf('f.ecwld', applied))).result.current.history.steps).toEqual([]);
    expect((await open(idOf('f.ecwld'))).result.current.history.steps).toHaveLength(1);
  });

  it('takes over the edits kept by the .ecwld alone, once', async () => {
    const old = { fileId: 'g.ecwld|1|1', steps: [], position: 0, revision: 0 };
    await saveEdits(old, { steps: [{ at: 0, ...step('old')() }], position: 1 });
    const { result } = await open(idOf('g.ecwld'));
    expect(result.current.history.steps).toHaveLength(1);
    await act(async () => expect(await result.current.add(step('new'))).toBe(true));
    const applied = new File(['y'], ECBSD.name, { lastModified: 2 });
    expect((await open(idOf('g.ecwld', applied))).result.current.history.steps).toEqual([]);
  });

  it('keeps the edits of a shared map apart, even if its host sends an ID of a map on this device', async () => {
    const own = await open(idOf('h.ecwld'));
    await act(async () => { await own.result.current.add(step('own')); });
    await saveEdits({ fileId: 'i.ecwld|1|1', steps: [], position: 0, revision: 0 }, { steps: [], position: 0 });
    expect((await open(sharedMapId(idOf('h.ecwld')))).result.current.history.steps).toEqual([]);
    await open(sharedMapId('i.ecwld|1|1'));
    expect((await loadEdits('i.ecwld|1|1')).revision).toBe(1);
  });

  it('does not overwrite the edits of another tab', async () => {
    const { result, onError } = await open(idOf('c.ecwld'));
    const other = await loadEdits(idOf('c.ecwld'));
    await saveEdits(other, { steps: [{ at: 0, ...step('other')() }], position: 1 });
    await act(async () => expect(await result.current.add(step('mine'))).toBe(false));
    expect(onError).toHaveBeenCalledWith(expect.stringContaining('another tab'));
    expect((await loadEdits(idOf('c.ecwld'))).steps.map(({ title }) => title)).toEqual(['other']);
  });

  it('makes changes of an agent in turn, and starts editing', async () => {
    const { result, rerender, onError } = await open(idOf('d.ecwld'));
    await act(async () => {
      const slow = result.current.change(async (history) => {
        await new Promise((resolve) => setTimeout(resolve, 20));
        return addStep(history, { at: 0, ...step('agent')() });
      }, true);
      await Promise.all([slow, result.current.add(step('user'))]);
    });
    expect(result.current.history.steps.map(({ title }) => title)).toEqual(['agent', 'user']);
    expect(result.current.editing).toBe(true);
    await expect(result.current.change(async () => { throw new Error('no'); })).rejects.toThrow('no');

    let go = () => {};
    const late = result.current.change(async (history) => {
      await new Promise<void>((resolve) => { go = resolve; });
      return addStep(history, { at: 0, ...step('late')() });
    });
    await act(async () => rerender({ id: idOf('e.ecwld') }));
    go();
    await expect(late).rejects.toThrow('closed');
    await waitFor(() => expect(result.current).toMatchObject({ ready: true, editing: false }));
    expect((await loadEdits(idOf('d.ecwld'))).steps).toHaveLength(2);
    expect(onError).not.toHaveBeenCalled();
  });

  it('is never ready for a map that cannot be edited', async () => {
    const { result } = await open(null);
    await act(async () => {});
    expect(result.current.ready).toBe(false);
  });
});
