// @vitest-environment jsdom
import { lazy } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { loadPart } from '@shared/util/load-part';
import { LazyBoundary } from '../LazyBoundary';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('LazyBoundary', () => {
  it('shows the fallback, then the part', async () => {
    const Part = lazy(() => loadPart(Promise.resolve({ default: () => <p>the part</p> })));
    render(<LazyBoundary fallback="Loading"><Part /></LazyBoundary>);
    expect(screen.getByText('Loading')).toBeTruthy();
    expect(await screen.findByText('the part')).toBeTruthy();
  });

  it('offers a reload instead of a part that cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const Part = lazy(() => loadPart(Promise.reject(new TypeError('Failed to fetch'))));
    render(<><LazyBoundary fallback="Loading"><Part /></LazyBoundary><p>the rest</p></>);
    expect(await screen.findByRole('button', { name: 'Reload page' })).toBeTruthy();
    expect(screen.getByText('the rest')).toBeTruthy();
  });

  it('does not take an error of the part itself for a failed load', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const Broken = () => { throw new Error('broken part'); };
    expect(() => render(<LazyBoundary fallback="Loading"><Broken /></LazyBoundary>)).toThrow('broken part');
  });
});
