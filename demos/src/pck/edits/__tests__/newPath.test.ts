import { expect, it } from 'vitest';
import { newPathError } from '../newPath';

const check = (path: string) => newPathError(path, 'models/npcs/a.ecm', ['models/npcs/a.ecm']);

it('accepts a new path in the same archive, with any slashes and case', () => {
  expect(check('models/new/b.dds')).toBeNull();
  expect(check('Models\\npcs\\B.dds')).toBeNull();
});

it('refuses paths that the game would not find or that are taken', () => {
  expect(check('gfx/b.dds')).toContain('must start with models/');
  expect(check('Models\\npcs\\A.ecm')).toContain('already exists');
  for (const path of ['', 'models/', 'models//b.dds', 'models/../b.dds']) {
    expect(check(path)).toBe('The path is not valid.');
  }
});

it('accepts any folder next to a file that is not in one', () => {
  expect(newPathError('b.dds', 'a.ecm', [])).toBeNull();
});
