// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SharePanel } from '../SharePanel';
import type { ShareHostState } from '../useShareHost';

function makeShare(overrides: Partial<ShareHostState> = {}): ShareHostState {
  return {
    status: 'idle',
    roomCode: null,
    shareUrl: null,
    activity: [],
    error: null,
    reconnect: null,
    stats: null,
    guests: null,
    guestLabels: {},
    start: vi.fn(async () => {}),
    stop: vi.fn(),
    clearActivity: vi.fn(),
    notifyManifestChanged: vi.fn(),
    ...overrides,
  };
}

beforeEach(() => {
  cleanup();
  // jsdom does not implement HTMLDialogElement.showModal/close.
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});

describe('SharePanel', () => {
  it('shows warning modal describing relayed HTTPS traffic before starting', () => {
    const share = makeShare();
    render(<SharePanel share={share} />);

    fireEvent.click(screen.getByTestId('share-toggle'));
    expect(screen.getByText(/relayed HTTPS link/i)).toBeTruthy();

    fireEvent.click(screen.getByTestId('share-start'));
    const modal = screen.getByTestId('share-warning-modal');
    expect(modal.hasAttribute('open')).toBe(true);
    expect(modal.textContent).toMatch(/Cloudflare Worker/i);
    expect(modal.textContent).toMatch(/not end-to-end encrypted/i);
    expect(modal.textContent).not.toMatch(/PeerJS/i);

    fireEvent.click(screen.getByTestId('share-confirm-start'));
    expect(share.start).toHaveBeenCalledTimes(1);
    expect(modal.hasAttribute('open')).toBe(false);
  });

  it('shows active link and activity log entries', () => {
    const share = makeShare({
      status: 'active',
      roomCode: 'ABCDEFGHJKLMNPQR',
      shareUrl: 'https://smertig.github.io/autoangel-rs/master/demo/pck/#share=ABCDEFGHJKLMNPQR',
      activity: [
        {
          id: 1,
          at: Date.now(),
          action: 'request',
          op: 'file',
          target: 'models.pck:a.ecm',
          bytes: 512,
          durationMs: 12,
        },
      ],
    });
    render(<SharePanel share={share} />);

    fireEvent.click(screen.getByTestId('share-toggle'));
    expect(screen.getByDisplayValue(/#share=ABCDEFGHJKLMNPQR/)).toBeTruthy();

    fireEvent.click(screen.getByText(/Activity log \(1\)/));
    const log = screen.getByTestId('share-activity-log');
    expect(log.textContent).toMatch(/models\.pck:a\.ecm/);
  });

  it('keeps the invite link and shows retry countdown while reconnecting', () => {
    const share = makeShare({
      status: 'reconnecting',
      roomCode: 'ABCDEFGHJKLMNPQR',
      shareUrl: 'https://example.com/pck/#share=ABCDEFGHJKLMNPQR',
      error: 'Relay connection closed unexpectedly',
      reconnect: { attempt: 3, nextAt: Date.now() + 5_000 },
    });
    render(<SharePanel share={share} />);

    fireEvent.click(screen.getByTestId('share-toggle'));
    expect(screen.getByTestId('share-status').textContent).toBe(
      'Reconnecting… (attempt 3, next in 5s)',
    );
    expect(screen.getByDisplayValue(/#share=ABCDEFGHJKLMNPQR/)).toBeTruthy();
    expect(screen.getByText(/link stays the same/i)).toBeTruthy();
    expect(screen.getByText('Stop')).toBeTruthy();
  });

  it('shows guests, session stats, shared items and labelled log entries', () => {
    const share = makeShare({
      status: 'active',
      roomCode: 'ABCDEFGHJKLMNPQR',
      shareUrl: 'https://example.com/pck/#share=ABCDEFGHJKLMNPQR',
      stats: {
        startedAt: Date.now() - 754_000,
        requests: 148,
        bytesSent: 3 * 1024 * 1024,
        lastRequestAt: Date.now(),
      },
      guests: ['g1', 'g2'],
      guestLabels: { g1: 'Guest A', g2: 'Guest B' },
      activity: [
        { id: 2, at: Date.now(), action: 'request', guest: 'g1', target: 'models.pck:a.ecm' },
        { id: 1, at: Date.now(), action: 'guest_joined', guest: 'g2' },
      ],
    });
    render(
      <SharePanel share={share} sharedItems={['models.pck', 'gfx.pck']} sharedItemsTitle="Shared packages" />,
    );

    expect(screen.getByTestId('share-guest-count').textContent).toBe('2');
    fireEvent.click(screen.getByTestId('share-toggle'));
    expect(screen.getByTestId('share-status').textContent).toBe('Live · 2 guests connected');
    const stats = screen.getByTestId('share-stats').textContent;
    expect(stats).toMatch(/12:34/);
    expect(stats).toMatch(/148/);
    expect(stats).toMatch(/3(\.0)? MB/);
    expect(screen.getByTestId('share-items').textContent).toMatch(/Shared packages \(2\).*models\.pck.*gfx\.pck/);

    fireEvent.click(screen.getByText(/Activity log \(2\)/));
    const rows = screen.getByTestId('share-activity-log').textContent;
    expect(rows).toMatch(/Guest Amodels\.pck:a\.ecm/);
    expect(rows).toMatch(/Guest Bconnected/);
    expect(screen.getAllByTestId('toast').map((t) => t.textContent)).toEqual([
      expect.stringContaining('Guest B connected'),
    ]);
  });

  it('summarizes requests on the collapsed button and keeps their age current', () => {
    vi.useFakeTimers();
    try {
      const stats = { startedAt: Date.now(), requests: 0, bytesSent: 0, lastRequestAt: null };
      const { rerender } = render(<SharePanel share={makeShare()} />);
      expect(screen.queryByTestId('share-summary')).toBeNull();
      const show = (overrides: Partial<ShareHostState>) => {
        rerender(<SharePanel share={makeShare(overrides)} />);
        return screen.getByTestId('share-summary').textContent;
      };
      const wait = (ms: number) => {
        act(() => void vi.advanceTimersByTime(ms));
        return screen.getByTestId('share-summary').textContent;
      };

      expect(show({ status: 'starting' })).toBe('connecting…');
      expect(show({ status: 'active', stats })).toBe('no requests yet');
      const used = { ...stats, requests: 12, lastRequestAt: Date.now() };
      expect(show({ status: 'active', stats: used })).toBe('12 req · just now');
      expect(wait(12_000)).toBe('12 req · 12s ago');
      expect(wait(5 * 60_000)).toBe('12 req · 5m ago');
      expect(show({ status: 'reconnecting', stats: used })).toBe('reconnecting…');
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the plain live status when the relay does not report guests', () => {
    render(<SharePanel share={makeShare({ status: 'active', shareUrl: 'https://x/#share=A' })} />);
    expect(screen.queryByTestId('share-guest-count')).toBeNull();
    fireEvent.click(screen.getByTestId('share-toggle'));
    expect(screen.getByTestId('share-status').textContent).toBe('Live · sharing read-only');
  });
});
