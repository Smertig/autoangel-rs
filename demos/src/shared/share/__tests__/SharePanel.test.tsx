// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach, beforeAll } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SharePanel } from '../SharePanel';
import type { ShareHostState } from '../useShareHost';

beforeAll(() => {
  // jsdom does not implement HTMLDialogElement.showModal/close natively.
  if (typeof HTMLDialogElement !== 'undefined') {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function close() {
      this.removeAttribute('open');
    };
  }
});

afterEach(cleanup);

function makeShareState(overrides: Partial<ShareHostState> = {}): ShareHostState {
  return {
    status: 'idle',
    roomCode: null,
    shareUrl: null,
    guests: [],
    activity: [],
    error: null,
    start: vi.fn().mockResolvedValue(undefined),
    stop: vi.fn(),
    clearActivity: vi.fn(),
    broadcastEvent: vi.fn(),
    ...overrides,
  };
}

describe('SharePanel', () => {
  it('opens the native <dialog> warning modal before calling start()', () => {
    const share = makeShareState();
    render(<SharePanel share={share} />);

    fireEvent.click(screen.getByTestId('share-toggle'));
    const startTrigger = screen.getByTestId('share-start');
    fireEvent.click(startTrigger);

    const modal = screen.getByTestId('share-warning-modal') as HTMLDialogElement;
    expect(modal.tagName).toBe('DIALOG');
    expect(modal.hasAttribute('open')).toBe(true);
    expect(modal.textContent).toContain('any archives you open while sharing is active');
    expect(document.activeElement).toBe(screen.getByText('Cancel'));
    expect(share.start).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Cancel'));
    expect(modal.hasAttribute('open')).toBe(false);
    expect(share.start).not.toHaveBeenCalled();

    fireEvent.click(startTrigger);
    fireEvent.click(screen.getByTestId('share-confirm-start'));
    expect(modal.hasAttribute('open')).toBe(false);
    expect(share.start).toHaveBeenCalledTimes(1);
  });

  it('shows active invite link, guest summary, and activity log', () => {
    const share = makeShareState({
      status: 'active',
      roomCode: 'ABCD1234',
      shareUrl: 'https://example.test/pck/#share=ABCD1234',
      guests: [{ id: 'g1', label: 'Guest #1', connectedAt: 1, requestCount: 3, bytesSent: 2048 }],
      activity: [
        {
          id: 1,
          at: 1_700_000_000_000,
          guestId: 'g1',
          guestLabel: 'Guest #1',
          action: 'request',
          name: 'get_file',
          target: 'models.pck:a.smd',
          bytes: 2048,
          durationMs: 12,
        },
      ],
    });
    render(<SharePanel share={share} />);

    fireEvent.click(screen.getByTestId('share-toggle'));
    expect(screen.getByDisplayValue('https://example.test/pck/#share=ABCD1234')).toBeTruthy();
    expect(screen.getByText('Guest #1')).toBeTruthy();

    fireEvent.click(screen.getByText(/Activity log \(1\)/));
    expect(screen.getByTestId('share-activity-log').textContent).toContain('models.pck:a.smd');
  });
});
