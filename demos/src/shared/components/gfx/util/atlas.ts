export interface AtlasFrame {
  offset: [number, number];
  repeat: [number, number];
}

/**
 * Compute UV offset/repeat for a flipbook atlas frame at time `tMs`. Frames go
 * row by row from the image's top-left corner, where V is 0 (textures load with
 * `flipY = false`). `intervalMs == 0` pins to frame 0.
 */
export function sampleAtlasFrame(
  row: number,
  col: number,
  intervalMs: number,
  tMs: number,
): AtlasFrame {
  const totalFrames = Math.max(1, row * col);
  const frame = intervalMs > 0 ? Math.floor(tMs / intervalMs) % totalFrames : 0;
  const r = Math.floor(frame / col);
  const c = frame % col;
  return { offset: [c / col, r / row], repeat: [1 / col, 1 / row] };
}
