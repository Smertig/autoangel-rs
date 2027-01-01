// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { EMPTY_PACKAGE_VIEW } from '@shared/package';
import type { DownloadReport } from '@shared/formats/types';
import { MissingFilesPanel } from '../MissingFilesPanel';

afterEach(cleanup);

const show = (report: Partial<DownloadReport>, onClose = () => {}) => render(
  <MissingFilesPanel
    report={{ fileCount: 2, missing: [], unparsed: [], ...report }}
    pkg={EMPTY_PACKAGE_VIEW}
    onClose={onClose}
  />,
);

describe('MissingFilesPanel', () => {
  it('stays hidden when the model is complete', () => {
    show({});
    expect(screen.queryByTestId('missing-files')).toBeNull();
  });

  it('shows every file that refers to a missing one', () => {
    const onClose = vi.fn();
    show({
      missing: [{ candidates: ['gfx/a.gfx'], referencedBy: ['models/a.ecm', 'models/b.ecm'] }],
    }, onClose);
    for (const text of ['Downloaded 2 files, 1 not found', 'gfx.pck is not open (1)', 'models/a.ecm', 'models/b.ecm']) {
      expect(screen.getByText(text)).toBeTruthy();
    }
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('shows files that could not be read even when nothing is missing', () => {
    show({ unparsed: ['gfx/broken.gfx'] });
    expect(screen.getByText('Downloaded 2 files')).toBeTruthy();
    expect(screen.getByText('gfx/broken.gfx')).toBeTruthy();
  });
});
