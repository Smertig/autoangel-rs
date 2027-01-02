// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { addStep } from '@shared/edits/history';
import { loadEdits, saveEdits } from '../store';
import { useMapEdits } from '../useMapEdits';

const fileOf = (name: string) => new File(['x'], name, { lastModified: 1 });
const step = (title: string) => () => ({ title, changes: [{ id: 5, model: null }] });

async function open(file: File | null, onError = vi.fn()) {
  const hook = renderHook(({ file }) => useMapEdits(file, onError), { initialProps: { file } });
  if (file) await waitFor(() => expect(hook.result.current.ready).toBe(true));
  return { ...hook, onError };
}

describe('useMapEdits', () => {
  it('keeps the steps of each map', async () => {
    const first = await open(fileOf('a.ecwld'));
    await act(async () => {
      // Each one starts from the result of the previous one.
      await Promise.all(['one', 'two', 'three'].map((title) => first.result.current.add(step(title))));
      await first.result.current.goTo(1);
      await first.result.current.add(step('four'));
    });
    first.unmount();

    const again = await open(fileOf('a.ecwld'));
    expect(again.result.current.history.steps.map(({ title }) => title)).toEqual(['one', 'four']);
    expect(again.result.current.editing).toBe(false);
    act(() => again.result.current.setEditing(true));
    again.rerender({ file: fileOf('b.ecwld') });
    await waitFor(() => expect(again.result.current).toMatchObject({ ready: true, editing: false }));
    expect(again.result.current.history.steps).toEqual([]);
  });

  it('does not overwrite the edits of another tab', async () => {
    const { result, onError } = await open(fileOf('c.ecwld'));
    const other = await loadEdits('c.ecwld|1|1');
    await saveEdits(other, { steps: [{ at: 0, ...step('other')() }], position: 1 });
    await act(async () => expect(await result.current.add(step('mine'))).toBe(false));
    expect(onError).toHaveBeenCalledWith(expect.stringContaining('another tab'));
    expect((await loadEdits('c.ecwld|1|1')).steps.map(({ title }) => title)).toEqual(['other']);
  });

  it('makes changes of an agent in turn, and starts editing', async () => {
    const { result, rerender, onError } = await open(fileOf('d.ecwld'));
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
    await act(async () => rerender({ file: fileOf('e.ecwld') }));
    go();
    await expect(late).rejects.toThrow('closed');
    await waitFor(() => expect(result.current).toMatchObject({ ready: true, editing: false }));
    expect((await loadEdits('d.ecwld|1|1')).steps).toHaveLength(2);
    expect(onError).not.toHaveBeenCalled();
  });

  it('is not for maps of someone else', async () => {
    const { result } = await open(null);
    await act(async () => {});
    expect(result.current.ready).toBe(false);
  });
});
