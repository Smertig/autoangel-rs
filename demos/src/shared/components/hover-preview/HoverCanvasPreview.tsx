import { useEffect, useRef, useState } from 'react';
import { HOVER_FIT_STYLE } from '@shared/formats/hover-style';
import type { PackageView } from '@shared/package';
import type { AutoangelModule } from '../../../types/autoangel';
import type { HoverCanvasRenderer } from './types';

export type { HoverCanvasRenderArgs, HoverCanvasRenderer } from './types';

interface HoverCanvasPreviewProps {
  path: string;
  data: Uint8Array;
  pkg: PackageView;
  wasm: AutoangelModule;
  render: HoverCanvasRenderer;
  /** Inserted into the error message: "Failed to render <label>: …". */
  label: string;
  width?: number;
  height?: number;
}

/** Shared hover-popover shell for canvas-based previews (BMD, GFX, ECM).
 *  Handles the mount/disposed-flag/cleanup-on-unmount race; renders the error
 *  fallback when the render helper rejects. */
export function HoverCanvasPreview({
  path, data, pkg, wasm, render, label, width = 280, height = 280,
}: HoverCanvasPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  /** With what failed, as other contents may be fine. */
  const [failed, setFailed] = useState<{ pkg: PackageView; data: Uint8Array; error: string } | null>(null);

  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;

    (async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      try {
        const dispose = await render({
          canvas, path, data, pkg, wasm,
          cancelled: () => disposed,
        });
        if (disposed) {
          dispose();
          return;
        }
        cleanup = dispose;
      } catch (e) {
        if (!disposed) {
          const error = `Failed to render ${label}: ${e instanceof Error ? e.message : String(e)}`;
          setFailed({ pkg, data, error });
        }
      }
    })();

    return () => {
      disposed = true;
      cleanup?.();
    };
  }, [path, data, pkg, wasm, render, label]);

  if (failed?.pkg === pkg && failed.data === data) {
    return <div style={{ color: '#c66', fontSize: 11, padding: 8 }}>{failed.error}</div>;
  }
  return <canvas ref={canvasRef} width={width} height={height} style={HOVER_FIT_STYLE} />;
}
