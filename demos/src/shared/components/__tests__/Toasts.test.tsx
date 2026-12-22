// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

// jsdom lacks AnimationEvent, which makes React listen for `webkitAnimationEnd`
// instead of `animationend`; React picks the name when react-dom loads.
(globalThis as { AnimationEvent?: unknown }).AnimationEvent ??= class extends Event {};
const { act, cleanup, fireEvent, render, renderHook, screen } = await import('@testing-library/react');
const { ToastStack, useToasts } = await import('../Toasts');

afterEach(cleanup);

let api!: ReturnType<typeof useToasts>;
function Harness() {
  api = useToasts();
  return <ToastStack toasts={api.toasts} onDismiss={api.dismiss} />;
}

describe('toasts', () => {
  it('dismisses a toast when its countdown ends or its close button is clicked', () => {
    render(<Harness />);
    act(() => api.push({ kind: 'success', title: 'Host opened gfx.pck' }));
    act(() => api.push({ kind: 'neutral', title: 'Host closed models.pck' }));
    const toasts = screen.getAllByTestId('toast');
    expect(toasts.map((t) => t.textContent)).toEqual([
      expect.stringContaining('Host opened gfx.pck'),
      expect.stringContaining('Host closed models.pck'),
    ]);

    fireEvent.animationEnd(toasts[0].querySelector('[style]')!);
    expect(screen.getAllByTestId('toast')).toHaveLength(1);

    fireEvent.click(screen.getByLabelText('Dismiss'));
    expect(screen.queryByTestId('toast-stack')).toBeNull();
  });

  it('keeps only the newest toasts', () => {
    const { result } = renderHook(() => useToasts());
    act(() => {
      for (let i = 1; i <= 6; i++) result.current.push({ kind: 'warning', title: `t${i}` });
    });
    expect(result.current.toasts.map((t) => t.title)).toEqual(['t3', 't4', 't5', 't6']);
  });
});
