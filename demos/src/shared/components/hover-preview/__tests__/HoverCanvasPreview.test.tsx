// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { EMPTY_PACKAGE_VIEW } from '@shared/package';
import type { AutoangelModule } from '../../../../types/autoangel';
import { HoverCanvasPreview } from '../HoverCanvasPreview';

it('draws other contents after some have failed', async () => {
  const draw = vi.fn(async ({ data }: { data: Uint8Array }) => {
    if (data[0] === 0) throw new Error('broken');
    return () => {};
  });
  const preview = (data: Uint8Array) => (
    <HoverCanvasPreview
      path="a.ecm" data={data} pkg={EMPTY_PACKAGE_VIEW} wasm={{} as AutoangelModule} render={draw} label="it"
    />
  );
  const { container, rerender } = render(preview(new Uint8Array([0])));
  await screen.findByText('Failed to render it: broken');
  rerender(preview(new Uint8Array([1])));
  await waitFor(() => expect(draw).toHaveBeenCalledTimes(2));
  expect(container.querySelector('canvas')).not.toBeNull();
});
