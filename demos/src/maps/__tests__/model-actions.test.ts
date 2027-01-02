import { expect, it } from 'vitest';
import { newModelAction, playedAction } from '../model-actions';

it.each([
  ['rests by default', ['站立', '休闲'], '', '休闲'],
  ['stands if it cannot rest', ['跳', '站立'], '站立', '站立'],
  ['keeps still if it can do neither', ['跳'], '', null],
])('a new model %s', (_, names, written, played) => {
  expect(newModelAction(names)).toBe(written);
  expect(playedAction(names, written)).toBe(played);
});

it('plays what the map names, if the model has it', () => {
  expect(playedAction(['跳', '休闲'], '跳')).toBe('跳');
  expect(playedAction(['跳', '休闲'], 'fly')).toBe('休闲');
});
