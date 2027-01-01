import { addStep } from '@shared/edits/history';
import { describe, expect, it } from 'vitest';
import {
  NO_HISTORY, countChanges, currentChanges, type EditStep, type FileChange,
} from '../types';

const content = new Blob(['x']);
const step = (title: string, path: string, change: FileChange | null, fileId = 'a'): EditStep =>
  ({ at: 0, title, files: [{ fileId, path, change }] });

const replaced = step('1', 'a/x', { status: 'modified', content });
const deleted = step('2', 'a/x', { status: 'deleted' });
const added = step('3', 'b/y', { status: 'added', content }, 'b');
const history = [replaced, deleted, added].reduce(addStep, NO_HISTORY);

describe('currentChanges', () => {
  it('takes the last change of every file up to the position', () => {
    expect(countChanges(currentChanges(history)))
      .toEqual({ added: 1, modified: 0, deleted: 1, total: 2 });
    expect(countChanges(currentChanges({ ...history, position: 1 })))
      .toEqual({ added: 0, modified: 1, deleted: 0, total: 1 });
  });

  it('forgets a file that is as in the archive again', () => {
    const reverted = addStep({ ...history, position: 2 }, step('4', 'a/x', null));
    expect(currentChanges(reverted).size).toBe(0);
  });
});

it('a step after undoing replaces the undone ones', () => {
  const next = addStep({ ...history, position: 1 }, added);
  expect(next).toEqual({ steps: [replaced, added], position: 2 });
});
