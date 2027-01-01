// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { PackageView } from '@shared/package';
import type { AutoangelModule } from '../../../types/autoangel';
import { FilePreview } from '../FilePreview';

const format = {
  Viewer: () => null,
  downloadActions: () => [
    { label: 'Download file', onClick: async () => {} },
    { label: 'Download model', onClick: async () => {} },
  ],
};
vi.mock('@shared/formats/registry', () => {
  const loader = { name: 'model', load: async () => format };
  return { findFormat: () => loader, lazyFormatComponent: () => () => null };
});

describe('FilePreview', () => {
  it('keeps the download menu of the format while its props change', async () => {
    const props = { path: 'a.ecm', pkg: {} as PackageView, wasm: {} as AutoangelModule };
    const { rerender } = render(<FilePreview {...props} onNavigateToFile={() => {}} />);
    await screen.findByText('Download file ▾');

    // The app passes a new callback whenever the session is saved.
    rerender(<FilePreview {...props} onNavigateToFile={() => {}} />);
    expect(screen.queryByText('Download file ▾')).not.toBeNull();
  });
});
