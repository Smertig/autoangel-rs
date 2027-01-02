import { useEffect, useRef, type RefObject } from 'react';
import type { MapWorld } from '../map-world';
import type { Vec3 } from '../worker-protocol';
import type { SurfaceDrag } from './placing';

export interface Dragged {
  drag: SurfaceDrag;
  /** Show it at a point of the scene while it is dragged; where it was, if null. */
  show: (at: Vec3 | null) => void;
  /** Leave it where it was dropped. */
  save: (at: Vec3) => Promise<unknown>;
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
    const { drag, show, save, startSaving } = dragged;
    // The camera stays where it is.
    e.stopPropagation();
    world.camera.interrupt();
    const container = containerRef.current!;
    let dragging = false;
    const listeners = new AbortController();
    const options = { signal: AbortSignal.any([listeners.signal, closed]) };
    container.setPointerCapture(e.pointerId);
    container.addEventListener('pointermove', (move) => {
      if (move.pointerId !== e.pointerId) return;
      dragging ||= Math.hypot(move.clientX - e.clientX, move.clientY - e.clientY) > clickDistance;
      if (dragging) show(drag.move(move.clientX, move.clientY));
    }, options);
    const drop = async () => {
      const at = await drag.drop();
      if (at) await save(at);
    };
    container.addEventListener('pointerup', (up) => {
      if (up.pointerId !== e.pointerId) return;
      listeners.abort();
      const stop = startSaving();
      drop().catch((error) => onError(error instanceof Error ? error.message : String(error))).finally(stop);
    }, options);
    // Without `pointerup` before it, the browser has taken the pointer away.
    container.addEventListener('lostpointercapture', (lost) => {
      if (lost.pointerId !== e.pointerId) return;
      listeners.abort();
      show(null);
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
