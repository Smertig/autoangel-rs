import { useEffect, useRef, type RefObject } from 'react';
import type { MapWorld } from '../map-world';

export interface Dragged {
  /** Show it as the pointer at a point of the page drags it. */
  show: (clientX: number, clientY: number) => void;
  /** Leave it as it was shown last, if it was. */
  save: () => Promise<unknown>;
  /** Show it as it was. */
  cancel: () => void;
  /** It is dropped; what this returns is called once it is saved, if it could be. */
  startSaving: () => () => void;
}

interface SurfaceDragOptions {
  world: MapWorld;
  containerRef: RefObject<HTMLElement | null>;
  /** A pointer that moved farther than this, in pixels, is dragging. */
  clickDistance: number;
  onError: (message: string) => void;
}

/** Drags what `grab` finds under the pointer, if anything, instead of moving the camera. */
export function useSurfaceDrag(
  { world, containerRef, clickDistance, onError }: SurfaceDragOptions, grab: (e: PointerEvent) => Dragged | null,
): void {
  const startRef = useRef<(e: PointerEvent, closed: AbortSignal) => void>(null);
  startRef.current = (e, closed) => {
    if (e.button !== 0 || !e.isPrimary || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const dragged = grab(e);
    if (!dragged) return;
    const { show, save, cancel, startSaving } = dragged;
    // The camera stays where it is.
    e.stopPropagation();
    world.camera.interrupt();
    const container = containerRef.current!;
    let dragging = false;
    const listeners = new AbortController();
    const options = { signal: AbortSignal.any([listeners.signal, closed]) };
    container.setPointerCapture(e.pointerId);
    closed.addEventListener('abort', cancel, { signal: listeners.signal });
    container.addEventListener('pointermove', (move) => {
      if (move.pointerId !== e.pointerId) return;
      dragging ||= Math.hypot(move.clientX - e.clientX, move.clientY - e.clientY) > clickDistance;
      if (dragging) show(move.clientX, move.clientY);
    }, options);
    container.addEventListener('pointerup', (up) => {
      if (up.pointerId !== e.pointerId) return;
      listeners.abort();
      const stop = startSaving();
      save().catch((error) => onError(error instanceof Error ? error.message : String(error))).finally(stop);
    }, options);
    // Without `pointerup` before it, the browser has taken the pointer away.
    container.addEventListener('lostpointercapture', (lost) => {
      if (lost.pointerId !== e.pointerId) return;
      listeners.abort();
      cancel();
    }, options);
  };

  useEffect(() => {
    const container = containerRef.current!;
    const closing = new AbortController();
    const down = (e: PointerEvent) => startRef.current!(e, closing.signal);
    // Before the canvas, where the camera starts to move.
    container.addEventListener('pointerdown', down, true);
    return () => {
      closing.abort();
      container.removeEventListener('pointerdown', down, true);
    };
  }, [containerRef]);
}
