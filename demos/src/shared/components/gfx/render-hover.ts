import { ensureThree, getThree } from '../model-viewer/internal/three';
import {
  spawnElementRuntime,
  RENDERABLE_KINDS,
  elementSkipReason,
  allActiveFinished,
} from '../gfx-runtime/registry';
import { disposePreloadedTextures, preloadGfxGraph } from '../gfx-runtime/preload';
import type { GfxElement } from './types';
import type { GfxElementRuntime } from '../gfx-runtime/types';
import type { HoverCanvasRenderArgs } from '../hover-preview/types';

/**
 * Animated GFX preview for the hover popover. Strips the full viewer down
 * to: parse, preload textures, spawn runtimes, animate. No sidebar / no
 * controls / no transport bar / nested containers skipped.
 *
 * Returns a cleanup function the caller invokes on unmount; cleanup
 * cancels the rAF loop, disposes runtimes + textures, and disposes the
 * renderer.
 */
export async function renderGfxHoverPreview(args: HoverCanvasRenderArgs): Promise<() => void> {
  const { canvas, data, pkg, wasm, cancelled } = args;

  await ensureThree();
  const { THREE } = getThree();

  const parsed = wasm.parseGfx(data);
  const elements: GfxElement[] = parsed.elements ?? [];

  const { preloadedTextures } = await preloadGfxGraph({
    wasm, pkg, seeds: [], extraElements: elements, cancelled,
  });
  if (cancelled()) {
    disposePreloadedTextures(preloadedTextures);
    return () => {};
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x101015);

  const w = canvas.clientWidth || 300;
  const h = canvas.clientHeight || 296;
  const camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 1000);
  camera.position.set(0, 1.5, 4);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(w, h, false);

  const runtimes: GfxElementRuntime[] = [];
  const spawnAll = () => {
    for (const el of elements) {
      if (elementSkipReason(el)) continue;
      if (!RENDERABLE_KINDS.has(el.body.kind)) continue;
      const rt = spawnElementRuntime(el.body, {
        three: THREE,
        gfxScale: parsed.default_scale ?? 1,
        gfxSpeed: parsed.play_speed ?? 1,
        alpha: { value: parsed.default_alpha ?? 1 },
        timeSpanSec: undefined,
        pkg,
        element: el,
        preloadedGfx: new Map(),
        preloadedTextures,
        camera,
      });
      if (!rt) continue;
      runtimes.push(rt);
      scene.add(rt.root);
    }
  };
  spawnAll();

  let last = performance.now();
  let rafId = 0;
  const loop = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    for (const rt of runtimes) rt.tick(dt);

    if (allActiveFinished(runtimes)) {
      for (const rt of runtimes) {
        scene.remove(rt.root);
        rt.dispose();
      }
      runtimes.length = 0;
      spawnAll();
      last = performance.now();
    }

    renderer.render(scene, camera);
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(rafId);
    for (const rt of runtimes) rt.dispose();
    runtimes.length = 0;
    disposePreloadedTextures(preloadedTextures);
    renderer.dispose();
  };
}
