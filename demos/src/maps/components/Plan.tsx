import { useEffect, useImperativeHandle, useRef, type PointerEvent, type Ref } from 'react';
import type { CameraView } from '../map-camera';
import { showPreview, type Previews } from '../previews';
import { drawRelief } from '../relief';
import { useTheme } from '../useTheme';
import type { MapOverview } from '../worker-protocol';
import styles from './MapView.module.css';

const MAX_WIDTH = 170;
const MAX_HEIGHT = 220;

export interface PlanHandle {
  setView: (view: CameraView) => void;
}

interface PlanProps {
  ref: Ref<PlanHandle>;
  name: string;
  map: MapOverview;
  /** Changes when more of the map has loaded. */
  revision: number;
  previews: Previews;
  view: CameraView;
  /** A point of the plan was pressed, in scene space. */
  onJump: (x: number, z: number) => void;
}

/** The map from above with the camera on it. */
export function Plan({ ref, name, map, revision, previews, view, onJump }: PlanProps) {
  const theme = useTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const markerRef = useRef<SVGGElement>(null);
  const scale = Math.min(MAX_WIDTH / map.width, MAX_HEIGHT / map.length);
  const width = map.width * scale;
  const height = map.length * scale;

  function markerTransform({ eye, target }: CameraView): string {
    const x = Math.min(width, Math.max(0, eye[0] * scale + width / 2));
    const y = Math.min(height, Math.max(0, eye[2] * scale + height / 2));
    const angle = (Math.atan2(target[0] - eye[0], eye[2] - target[2]) * 180) / Math.PI;
    return `translate(${x} ${y}) rotate(${angle})`;
  }

  useImperativeHandle(ref, () => ({
    setView: (next) => markerRef.current?.setAttribute('transform', markerTransform(next)),
  }));

  useEffect(() => { drawRelief(canvasRef.current!, map, theme); }, [map, revision, theme]);

  useEffect(() => {
    if (!previews.isCheap(name)) return;
    let active = true;
    previews.load(name, theme).then(
      (preview) => { if (active) showPreview(previewRef.current!, preview); },
      (e) => console.warn(`[maps] Preview of ${name} failed:`, e),
    );
    return () => { active = false; };
  }, [previews, name, theme]);

  function jump(e: PointerEvent) {
    const rect = canvasRef.current!.getBoundingClientRect();
    const clamp = (v: number) => Math.min(0.5, Math.max(-0.5, v));
    onJump(
      clamp((e.clientX - rect.left) / rect.width - 0.5) * map.width,
      clamp((e.clientY - rect.top) / rect.height - 0.5) * map.length,
    );
  }

  return (
    <div
      className={`${styles.panel} ${styles.plan}`}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); jump(e); }}
      onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) jump(e); }}
    >
      {/* Seen where the relief is not loaded yet. */}
      <canvas ref={previewRef} data-testid="plan-preview" className={styles.preview} style={{ width, height }} />
      <canvas ref={canvasRef} style={{ width, height }} />
      <svg width={width} height={height}>
        <g ref={markerRef} transform={markerTransform(view)}>
          <path d="M0 0L-13 -26A29 29 0 0 1 13 -26Z" />
          <circle r="3.5" />
        </g>
      </svg>
    </div>
  );
}
