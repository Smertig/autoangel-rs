// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useEdits } from '../useEdits';

const change = { fileId: 'a', path: 'x.txt', change: { status: 'added', content: new Blob(['x']) } } as const;

function open() {
  const errors: string[] = [];
  const view = renderHook(
    ({ fileIds, isStable }) => useEdits(fileIds, isStable, (e) => errors.push(e)),
    { initialProps: { fileIds: ['a'], isStable: false } },
  );
  return { ...view, errors };
}

it('keeps editing turned on while the first packages were being opened', async () => {
  const { result, rerender, errors } = open();
  act(() => result.current.setEditing(true));
  rerender({ fileIds: ['a', 'b'], isStable: true });
  await act(async () => { await result.current.addStep('Added x.txt', [change]); });
  expect(errors).toEqual([]);
  expect(result.current.editing).toBe(true);
  expect(result.current.history.steps).toHaveLength(1);
});

it('ends editing when other packages are opened instead', async () => {
  const { result, rerender } = open();
  rerender({ fileIds: ['a'], isStable: true });
  await act(async () => result.current.setEditing(true));
  rerender({ fileIds: ['c'], isStable: true });
  await waitFor(() => expect(result.current.editing).toBe(false));
});
