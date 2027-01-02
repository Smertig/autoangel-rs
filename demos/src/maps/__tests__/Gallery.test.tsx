// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Gallery } from '../components/Gallery';

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
afterEach(cleanup);

it('shows the main maps first', () => {
  const maps = ['a01', 'login', 'world', 'z1'];
  render(<Gallery maps={maps} loadPreview={vi.fn()} error={null} />);
  expect(screen.getAllByTestId('map-entry').map((e) => e.dataset.map)).toEqual(['world', 'login', 'a01', 'z1']);
});

it.each([
  ['Escape', () => fireEvent.keyDown(document.body, { key: 'Escape' }), 0],
  ['a press elsewhere', () => fireEvent.mouseDown(document.body), 0],
  ['the button', () => fireEvent.click(screen.getByRole('button', { name: 'Change folder' })), 1],
  ['the hint itself', () => fireEvent.click(screen.getByRole('status')), 1],
])('closes the hint about the opened folder by %s', (_, act, changes) => {
  const onAutoOpenedSeen = vi.fn();
  const onChangeFolder = vi.fn();
  const props = { maps: ['world'], loadPreview: vi.fn(), error: null, onChangeFolder, onAutoOpenedSeen };
  const { rerender } = render(<Gallery {...props} />);
  // Not seen yet.
  fireEvent.mouseDown(document.body);
  expect(onAutoOpenedSeen).not.toHaveBeenCalled();
  rerender(<Gallery {...props} autoOpened="Client" />);
  expect(screen.getByRole('status').textContent).toContain('Client');
  act();
  expect(onAutoOpenedSeen).toHaveBeenCalledOnce();
  expect(onChangeFolder).toHaveBeenCalledTimes(changes);
});
