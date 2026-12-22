// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TransferIndicator } from '../TransferIndicator';
import type { TransferState } from '../../share/transfers';

afterEach(cleanup);

const now = Date.now();
const STATE: TransferState = {
  active: [
    { id: 3, label: 'models.pck:wolf.ski', size: 2048, received: 1024, startedAt: now },
    { id: 4, label: 'gfx.pck:fire.dds', size: null, received: 0, startedAt: now },
  ],
  recent: [
    { id: 2, label: 'gfx.pck:fire.gfx', size: null, received: 0, startedAt: now, finishedAt: now, error: 'File not found' },
    { id: 1, label: 'models.pck:wolf.ecm', size: 512, received: 512, startedAt: now, finishedAt: now + 93 },
  ],
  totalFiles: 1,
  totalBytes: 1536,
};

describe('TransferIndicator', () => {
  it('stays hidden before the first download', () => {
    render(<TransferIndicator transfers={{ active: [], recent: [], totalFiles: 0, totalBytes: 0 }} />);
    expect(screen.queryByTestId('transfer-indicator')).toBeNull();
  });

  it('summarizes downloads and lists them on hover', () => {
    render(<TransferIndicator transfers={STATE} />);
    expect(screen.getByTestId('transfer-indicator').textContent).toBe('2 loading ·1.5 KB received');
    fireEvent.mouseEnter(screen.getByTestId('transfer-indicator'));
    const text = screen.getByTestId('transfer-popover').textContent;
    expect(text).toMatch(/Loading \(2\)/);
    expect(text).toMatch(/models\.pck:wolf\.ski1\.0 KB \/ 2\.0 KB · 50%/);
    expect(text).toMatch(/gfx\.pck:fire\.ddswaiting for host…/);
    expect(text).toMatch(/gfx\.pck:fire\.gfxFile not found/);
    expect(text).toMatch(/models\.pck:wolf\.ecm512 B · 93ms/);
    expect(text).toMatch(/Total: 1 file · 1\.5 KB/);
  });
});
