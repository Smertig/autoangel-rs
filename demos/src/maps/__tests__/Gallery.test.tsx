// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { Gallery } from '../components/Gallery';

it('shows the main maps first', () => {
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  const maps = new Map(['a01', 'login', 'world', 'z1'].map((name) => [name, new Map()]));
  render(<Gallery maps={maps} previews={new Map()} call={vi.fn()} error={null} />);
  expect(screen.getAllByTestId('map-entry').map((e) => e.dataset.map)).toEqual(['world', 'login', 'a01', 'z1']);
});
