import { ecmExtractor } from '../formats/ecm/extract';
import { gfxExtractor } from '../formats/gfx/extract';
import { skiExtractor } from '../formats/ski/extract';
import { smdExtractor } from '../formats/smd/extract';
import { discoverStckPaths, resolveRelative, tryFallbackSkiPath } from './model-dependencies';
import { walkGraph } from './walk-graph';
import type { AutoangelModule } from '../../types/autoangel';
import type { RawRef } from '../../pck/index/types';
import type { PackageView } from '../package';

export interface MissingFile {
  /** Paths the file was looked for at, in order. */
  candidates: string[];
  /** Files that refer to it. */
  referencedBy: string[];
}

export interface DependencyReport {
  /** Found files by archive path, the model itself first. */
  files: Map<string, Uint8Array>;
  missing: MissingFile[];
  /** Found files that failed to parse, so what they refer to is unknown. */
  unparsed: string[];
}

const EXTRACTORS = [ecmExtractor, smdExtractor, skiExtractor, gfxExtractor];

/** Files of the first directory of `ref` that has any, as the file index does. */
function listDirectory({ dirCandidates = [], dirExt = '' }: RawRef, pkg: PackageView): string[] {
  for (const dir of dirCandidates) {
    const found = pkg.list(`${dir}/`).filter((p) => p.toLowerCase().endsWith(dirExt));
    if (found.length > 0) return found;
  }
  return [];
}

/** Files an SMD uses without naming them: the viewer finds them the same way. */
async function impliedBySmd(path: string, refs: RawRef[], pkg: PackageView): Promise<string[]> {
  const implied = refs.some((r) => r.dirCandidates) ? [] : discoverStckPaths(path, undefined, pkg);
  if (!refs.some((r) => r.kind === 'skin')) {
    const skin = await tryFallbackSkiPath(path, pkg);
    if (skin) implied.push(skin);
  }
  return implied;
}

/**
 * File with the physics of a model, skin or effect. Older clients ignore these
 * files and newer ones work without them, so a missing one is not reported.
 */
function physicsPath(path: string, data: Uint8Array, wasm: AutoangelModule): string | null {
  if (/\.ecm$/i.test(path)) {
    using ecm = wasm.EcmModel.parse(data);
    return ecm.physFileName ? resolveRelative(path, ecm.physFileName) : null;
  }
  if (/\.ski$/i.test(path)) return path.replace(/ski$/i, 'sphy');
  if (/\.gfx$/i.test(path)) return path.replace(/gfx$/i, 'gphy');
  return null;
}

/**
 * Collect a model with everything it refers to, directly or through other
 * files: skeletons, skins, animations, textures, child models, effects, sounds,
 * physics.
 */
export async function collectDependencies(
  wasm: AutoangelModule,
  modelPath: string,
  pkg: PackageView,
): Promise<DependencyReport> {
  const files = new Map<string, Uint8Array>();
  const missing = new Map<string, { candidates: string[]; referencedBy: Set<string> }>();
  const unparsed: string[] = [];

  async function visit(path: string): Promise<string[]> {
    const data = await pkg.read(path);
    if (!data) throw new Error(`File not found: ${path}`);
    files.set(path, data);

    const extractor = EXTRACTORS.find((x) => path.toLowerCase().endsWith(x.ext));
    if (!extractor) return [];
    let refs: RawRef[];
    let physics: string | null;
    try {
      refs = extractor.extract(data, path, wasm);
      physics = physicsPath(path, data, wasm);
    } catch (e) {
      console.warn('[collect-dependencies] parse failed:', path, e);
      unparsed.push(path);
      return [];
    }

    const found = extractor === smdExtractor ? await impliedBySmd(path, refs, pkg) : [];
    const physicsFile = physics && pkg.resolve(physics);
    if (physicsFile) found.push(physicsFile);
    for (const ref of refs) {
      if (ref.dirCandidates) {
        found.push(...listDirectory(ref, pkg));
        continue;
      }
      const { candidates } = ref;
      const resolved = candidates.map(pkg.resolve).find((p) => p !== null);
      if (resolved) {
        found.push(resolved);
        continue;
      }
      const key = candidates.join('\n');
      const entry = missing.get(key) ?? { candidates, referencedBy: new Set() };
      missing.set(key, entry);
      entry.referencedBy.add(path);
    }
    return found;
  }

  await walkGraph([pkg.resolve(modelPath) ?? modelPath], async (paths) => {
    const found: string[] = [];
    // One at a time: a share session rejects too many requests at once.
    for (const path of paths) found.push(...await visit(path));
    return found;
  });

  return {
    files,
    missing: [...missing.values()].map((m) => ({ ...m, referencedBy: [...m.referencedBy] })),
    unparsed,
  };
}
