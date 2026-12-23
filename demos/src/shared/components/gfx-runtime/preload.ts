import { ENGINE_PATH_PREFIXES } from '../gfx/util/resolveEnginePath';
import { loadParticleTexture, resolveTexturePath } from './texture';
import { shaderTextureFile } from './pixel-shader';
import { hlslTextureFiles, withShaderTexture } from './hlsl-shader';
import { createGfxLoader } from './loader';
import { loadModel, type PreloadedModel } from './model/load';
import type { PreloadedTexture } from './types';
import type { GfxElement } from '../gfx/types';
import type { AutoangelModule } from '../../../types/autoangel';
import type { PackageView } from '@shared/package';

export interface GfxLike { elements: any[] }

export interface PreloadOpts {
  wasm: AutoangelModule;
  pkg: PackageView;
  /** Resolved (canonical-cased) GFX paths to seed the BFS load. */
  seeds: string[];
  /** Top-level elements whose textures and models should also be collected. Use
   *  when the "parent" GFX isn't itself in the preloadedGfx map (e.g. the
   *  GFX viewer's currently-open file). */
  extraElements?: GfxElement[];
  /** Optional cancel signal. Textures and models loaded after this returns true
   *  are disposed instead of stored. */
  cancelled?: () => boolean;
}

export interface PreloadResult {
  preloadedGfx: Map<string, GfxLike>;
  preloadedTextures: Map<string, PreloadedTexture>;
  preloadedModels: Map<string, PreloadedModel>;
}

/**
 * Resolve and load every nested-container GFX reachable from `seeds`, then
 * load every referenced texture and model in parallel. The decoder reads the lazy
 * three module via `getThree()`, so callers must `await ensureThree()`
 * before invoking this helper.
 */
export async function preloadGfxGraph(opts: PreloadOpts): Promise<PreloadResult> {
  const loader = createGfxLoader(opts.wasm, opts.pkg);
  const resolveGfxPath = (p: string) =>
    opts.pkg.resolveEngine(p, ENGINE_PATH_PREFIXES.gfx);

  const preloadedGfx = new Map<string, GfxLike>();
  const seen = new Set<string>();
  let pending: string[] = [];
  const enqueue = (p: string | null) => {
    if (p && !seen.has(p)) { seen.add(p); pending.push(p); }
  };
  for (const seed of opts.seeds) enqueue(seed);

  while (pending.length > 0) {
    const batch = pending; pending = [];
    const loaded = await Promise.all(batch.map(async (path) => {
      const gfx = await loader.load(path);
      return { path, gfx: gfx ? (gfx as GfxLike) : null };
    }));
    for (const { path, gfx } of loaded) {
      if (!gfx) continue;
      preloadedGfx.set(path, gfx);
      for (const el of gfx.elements ?? []) {
        if (el?.body?.kind === 'container' && el.body.gfx_path) {
          enqueue(resolveGfxPath(el.body.gfx_path));
        }
      }
    }
  }

  const texPaths = new Set<string>();
  /** Actions to load by model path. */
  const modelActions = new Map<string, Set<string>>();
  const collectAssets = (elements: GfxElement[] | undefined) => {
    for (const el of elements ?? []) {
      if (el.body?.kind === 'model') {
        const mp = opts.pkg.resolveEngine(el.body.model_path, ENGINE_PATH_PREFIXES.models);
        if (mp) {
          if (!modelActions.has(mp)) modelActions.set(mp, new Set());
          if (el.body.model_act_name) modelActions.get(mp)!.add(el.body.model_act_name);
        }
      }
      for (const file of [
        withShaderTexture(el).tex_file, shaderTextureFile(el), ...hlslTextureFiles(el),
      ]) {
        const tp = file ? resolveTexturePath(file, opts.pkg) : null;
        if (tp) texPaths.add(tp);
      }
    }
  };
  for (const gfx of preloadedGfx.values()) collectAssets(gfx.elements);
  if (opts.extraElements) collectAssets(opts.extraElements);

  const preloadedTextures = new Map<string, PreloadedTexture>();
  const loadTexture = async (texPath: string) => {
    try {
      const data = await opts.pkg.read(texPath);
      if (!data || data.byteLength === 0) return;
      const tex = await loadParticleTexture(opts.wasm, data, texPath);
      if (!tex) return;
      if (opts.cancelled?.()) {
        (tex as PreloadedTexture).dispose?.();
        return;
      }
      preloadedTextures.set(texPath, tex as PreloadedTexture);
    } catch (e) {
      console.warn('[gfx-runtime] texture preload failed:', texPath, e);
    }
  };
  const preloadedModels = new Map<string, PreloadedModel>();
  const loadModelInto = async (path: string, actions: Set<string>) => {
    try {
      const model = await loadModel(opts.wasm, opts.pkg, path, actions);
      if (!model) return;
      if (opts.cancelled?.()) model.dispose();
      else preloadedModels.set(path, model);
    } catch (e) {
      console.warn('[gfx-runtime] model preload failed:', path, e);
    }
  };
  await Promise.all([
    ...[...texPaths].map(loadTexture),
    ...[...modelActions].map(([path, actions]) => loadModelInto(path, actions)),
  ]);

  return { preloadedGfx, preloadedTextures, preloadedModels };
}

/** Preloaded data that holds GPU resources. */
export type PreloadedAssets = Pick<PreloadResult, 'preloadedTextures' | 'preloadedModels'>;

/** Dispose every preloaded texture and model and let the maps be GC'd. */
export function disposePreloaded(assets: PreloadedAssets): void {
  for (const tex of assets.preloadedTextures.values()) tex.dispose?.();
  for (const model of assets.preloadedModels.values()) model.dispose();
}
