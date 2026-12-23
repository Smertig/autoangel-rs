import { useEffect, useRef, useState } from 'react';
import { ensureThree } from '../../model-viewer/internal/three';
import { ENGINE_PATH_PREFIXES } from '../util/resolveEnginePath';
import {
  disposePreloaded, preloadGfxGraph, type PreloadResult as PreloadedGraph,
} from '../../gfx-runtime/preload';
import type { ViewerCtx } from '../types';

export interface PreloadResult {
  ready: boolean;
  preloaded: PreloadedGraph;
}

const EMPTY: PreloadedGraph = {
  preloadedGfx: new Map(), preloadedTextures: new Map(), preloadedModels: new Map(),
};

/**
 * Preload nested container GFX + every element's texture and model
 * referenced from `parsed`. Particle/decal runtimes render nothing without a preloaded
 * texture (engine parity — see `particle.ts:36-40`), so this is mandatory.
 */
export function useGfxPreload(parsed: any, context: ViewerCtx): PreloadResult {
  const [state, setState] = useState<PreloadResult>({
    ready: false,
    preloaded: EMPTY,
  });
  // Track the live assets so the cleanup handler can dispose them before
  // the effect re-runs or the component unmounts.
  const ownedAssetsRef = useRef<PreloadedGraph>(EMPTY);

  useEffect(() => {
    let cancelled = false;
    setState({ ready: false, preloaded: EMPTY });

    const run = async () => {
      const seeds: string[] = [];
      for (const el of parsed?.elements ?? []) {
        if (el?.body?.kind === 'container' && el.body.gfx_path) {
          const r = context.pkg.resolveEngine(el.body.gfx_path, ENGINE_PATH_PREFIXES.gfx);
          if (r) seeds.push(r);
        }
      }

      // The texture decoder reads the lazy three module via getThree(); nothing
      // else in this viewer's path primes it, so prime it here.
      await ensureThree();

      const preloaded = await preloadGfxGraph({
        wasm: context.wasm,
        pkg: context.pkg,
        seeds,
        extraElements: parsed?.elements ?? [],
        cancelled: () => cancelled,
      });

      if (cancelled) {
        disposePreloaded(preloaded);
        return;
      }
      ownedAssetsRef.current = preloaded;
      setState({ ready: true, preloaded });
    };

    run().catch((err) => {
      console.warn('[useGfxPreload] failed', err);
      if (!cancelled) setState({ ready: true, preloaded: EMPTY });
    });

    return () => {
      cancelled = true;
      disposePreloaded(ownedAssetsRef.current);
      ownedAssetsRef.current = EMPTY;
    };
  }, [parsed, context.wasm, context.pkg]);

  return state;
}
