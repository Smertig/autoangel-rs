import type { PackageView } from '../package';
import { basename, dirname, normalizePath } from './path';

// Helpers normalize their inputs — format fields read from WASM may still
// carry backslashes from the stored binary, but the canonical JS form is
// lowercase + forward-slash (see `shared/util/path.ts`).

/** Resolve a ref relative to a parent file's directory. */
export function resolveRelative(parentPath: string, ref: string): string {
  return normalizePath(dirname(normalizePath(parentPath)) + ref);
}

/**
 * Resolve a file reference that may be absolute (contains a separator) or relative.
 * Absolute paths are normalized to canonical JS form; relative ones are
 * resolved against parentPath.
 */
export function resolvePath(refPath: string, parentPath: string): string {
  return /[\\/]/.test(refPath)
    ? normalizePath(refPath)
    : resolveRelative(parentPath, refPath);
}

/**
 * Build candidate archive paths for a texture referenced by a SKI file.
 * The engine tries three locations in order: textures/ subdir, tex_<skinname>/ subdir, bare.
 */
export function textureCandidates(skiArchivePath: string, texName: string): string[] {
  const ski = normalizePath(skiArchivePath);
  const stem = basename(ski).replace(/\.ski$/i, '');
  return [
    resolveRelative(ski, 'textures/' + texName),
    resolveRelative(ski, 'tex_' + stem + '/' + texName),
    resolveRelative(ski, texName),
  ];
}

/**
 * Merge skin paths from SMD and ECM additional skins into a single deduplicated list.
 * SMD skins are relative to smdPath; ECM additional skins may be absolute or relative to ecmPath.
 */
export function collectSkinPaths(
  smdPath: string,
  smdSkinPaths: string[],
  ecmPath: string,
  ecmAdditionalSkins: string[],
): string[] {
  const paths: string[] = [];
  for (const sp of smdSkinPaths) {
    if (sp) paths.push(resolveRelative(smdPath, sp));
  }
  for (const sp of ecmAdditionalSkins) {
    const resolved = resolvePath(sp, ecmPath);
    if (!paths.includes(resolved)) paths.push(resolved);
  }
  return paths;
}

/**
 * Build candidate archive paths for a SKI file, already resolved against its parent.
 * Some archives store skins under models/ but reference them without the prefix.
 */
export function skinCandidates(skiPath: string): string[] {
  const direct = normalizePath(skiPath);
  return direct.startsWith('models/') ? [direct] : [direct, 'models/' + direct];
}

/** Load a SKI file from the first of its `skinCandidates` that exists. */
export async function tryLoadSki(
  skiPath: string,
  pkg: PackageView,
): Promise<{ data: Uint8Array; archivePath: string } | null> {
  for (const archivePath of skinCandidates(skiPath)) {
    const data = await pkg.read(archivePath);
    if (data) return { data, archivePath };
  }
  return null;
}

/**
 * Fallback used when an SMD declares no skins: player-character body models
 * are "headless" because the engine binds them at runtime via Lua
 * (`ECM_ReplaceSkinFile`) based on character composition. The most common
 * naming convention places a default SKI next to the SMD — probe for it.
 */
export async function tryFallbackSkiPath(
  smdPath: string,
  pkg: PackageView,
): Promise<string | null> {
  const guess = smdPath.replace(/\.smd$/i, '.ski');
  const result = await tryLoadSki(guess, pkg);
  return result?.archivePath ?? null;
}

/** Directory with the STCK files of a model: `tcks_<modelname>` unless the SMD names another. */
export function tcksDirPath(smdPath: string, smdTcksDir: string | undefined): string {
  const stem = basename(normalizePath(smdPath)).replace(/\.[^.]+$/i, '');
  return resolveRelative(smdPath, smdTcksDir || 'tcks_' + stem);
}

/** Discover STCK animation file paths for a model. */
export function discoverStckPaths(
  smdPath: string,
  smdTcksDir: string | undefined,
  pkg: PackageView,
): string[] {
  return pkg.list(tcksDirPath(smdPath, smdTcksDir)).filter((q) => q.endsWith('.stck'));
}
