// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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
});
