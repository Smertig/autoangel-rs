import { addStep } from '@shared/edits/history';
import { beforeEach, describe, expect, it } from 'vitest';
import 'fake-indexeddb/auto';
import {
  _resetForTests, clearEdits, deleteEdits, listChangeCounts, loadEdits, moveEdits, saveEdits,
} from '../store';
import { NO_HISTORY, type EditStep } from '../types';

const step = (path: string): EditStep => ({
  at: 1,
  title: path,
  files: [{ fileId: 'a', path, change: { status: 'added', content: new Blob([path]) } }],
});
const titles = async (setId: string) => (await loadEdits(setId))?.steps.map((s) => s.title);

beforeEach(async () => {
  await _resetForTests();
  await new Promise((resolve) => {
    indexedDB.deleteDatabase('autoangel-pck-edits').onsuccess = resolve;
  });
});

describe('edits store', () => {
  it('keeps steps, position and contents', async () => {
    const one = await saveEdits('a', null, addStep(NO_HISTORY, step('x')));
    const two = await saveEdits('a', one, addStep(one, step('y')));
    await saveEdits('a', two, { steps: two.steps, position: 1 });

    const loaded = (await loadEdits('a'))!;
    expect(loaded).toMatchObject({ position: 1, steps: [{ title: 'x' }, { title: 'y' }] });
    const { change } = loaded.steps[1].files[0];
    expect(change?.status === 'added' && (await change.content.text())).toBe('y');
    expect(await listChangeCounts()).toEqual(new Map([['a', 1]]));
  });

  it('drops undone steps when a new one is made', async () => {
    const one = await saveEdits('a', null, addStep(NO_HISTORY, step('x')));
    const two = await saveEdits('a', one, addStep(addStep(one, step('y')), step('z')));
    await saveEdits('a', two, addStep({ steps: two.steps, position: 1 }, step('w')));
    expect(await titles('a')).toEqual(['x', 'w']);
  });

  it('does not overwrite what another tab has saved', async () => {
    const one = await saveEdits('a', null, addStep(NO_HISTORY, step('x')));
    await saveEdits('a', one, addStep(one, step('other tab')));
    await expect(saveEdits('a', one, addStep(one, step('y')))).rejects.toThrow('another tab');
    await expect(saveEdits('a', null, addStep(NO_HISTORY, step('y')))).rejects.toThrow('another tab');
    expect(await titles('a')).toEqual(['x', 'other tab']);
  });

  it('moves to another set unless that has edits', async () => {
    const edits = await saveEdits('a', null, addStep(NO_HISTORY, step('x')));
    await saveEdits('b', null, addStep(NO_HISTORY, step('y')));
    expect(await moveEdits('a', edits, 'b')).toBe(false);
    expect(await moveEdits('a', edits, 'c')).toBe(true);
    expect(await titles('a')).toBeUndefined();
    expect(await titles('b')).toEqual(['y']);
    expect(await titles('c')).toEqual(['x']);
  });

  it('does not move what another tab has changed', async () => {
    const one = await saveEdits('a', null, addStep(NO_HISTORY, step('x')));
    await saveEdits('a', one, addStep(one, step('other tab')));
    expect(await moveEdits('a', one, 'b')).toBe(false);
    expect(await titles('a')).toEqual(['x', 'other tab']);
  });

  it('deletes the edits of one set or of all', async () => {
    await saveEdits('a', null, addStep(NO_HISTORY, step('x')));
    await saveEdits('b', null, addStep(NO_HISTORY, step('y')));
    await deleteEdits('a');
    expect(await listChangeCounts()).toEqual(new Map([['b', 1]]));
    await saveEdits('a', null, addStep(NO_HISTORY, step('z')));
    expect(await titles('a')).toEqual(['z']);
    await clearEdits();
    expect(await listChangeCounts()).toEqual(new Map());
  });
});
