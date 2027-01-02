/** Pasting and converting models as agents ask for it. */

import { collectDependencies } from '@shared/util/collect-dependencies';
import type { CopiedModel } from '@shared/util/copied-model';
import { normalizePath } from '@shared/util/path';
import type { AutoangelModule } from '../../types/autoangel';
import { editPackages, toStepFiles, type EditedPackages, type Originals } from '../edits/editedPackages';
import { rootOf } from '../edits/newPath';
import { chooseFiles, findTargets, patchStepTitle, planPatch } from '../edits/planPatch';
import { NO_CHANGES, type StepFile } from '../edits/types';
import { packageOf, viewPackages } from '../packageView';
import type { PackageSlot } from '../usePackageSlots';
import { conversionTitle, convertedFiles, convertFiles, type Conversion } from './convert';
import { detectVersions } from './detect';
import { FORMATS, newestVersions, type Versions } from './formats';
import { describeLosses } from './losses';
import { createPastePatch, pasteTargets, readCopiedFiles } from './paste';
import { savedVersions } from './saved';

/** What a step does, and what to tell the agent about it. */
export interface ModelPlan {
  title: string;
  files: StepFile[];
  report: object;
}

/** Versions by format, e.g. `{ ecm: 67 }`. */
export type AgentVersions = Record<string, number>;

const keyOf = (ext: string) => ext.slice(1);

export const VERSIONS_INPUT = {
  type: 'object',
  properties: Object.fromEntries(FORMATS.map(({ ext }) => [keyOf(ext), { type: 'integer' }])),
  additionalProperties: false,
};

/** Fails on versions that no files can be converted to. */
function toVersions(versions: AgentVersions): Versions {
  return Object.fromEntries(Object.entries(versions).map(([key, version]) => {
    const format = FORMATS.find(({ ext }) => keyOf(ext) === key);
    if (!format) throw new Error(`Unknown format: ${key}. Known ones: ${FORMATS.map(({ ext }) => keyOf(ext)).join(', ')}`);
    const { ext, name, convertsTo } = format;
    const oldest = convertsTo.at(-1)!;
    if (version < oldest) throw new Error(`${name} files cannot be converted to ${version}, only to ${oldest} or newer`);
    return [ext, version];
  }));
}

/** Versions by format, `newest` being those of the files before the conversion. */
const describeVersions = (newest: Versions, others: Record<string, Versions>) =>
  Object.fromEntries(Object.entries(newest).map(([ext, version]) => [keyOf(ext), {
    newest: version,
    ...Object.fromEntries(Object.entries(others).map(([name, versions]) => [name, versions[ext]])),
  }]));

const describeConversions = (conversions: readonly Conversion[]) => ({
  converted: conversions.filter((c) => 'data' in c).length,
  losses: conversions.flatMap((c) =>
    ('lost' in c && c.lost.length > 0 ? [{ path: c.path, lost: describeLosses(c.lost) }] : [])),
  failed: conversions.flatMap((c) => ('error' in c ? [{ path: c.path, error: c.error }] : [])),
});

/** The package for each root folder of a patch; of several ones, that in `pkgIds`. */
function chooseTargets(targets: ReadonlyMap<string, PackageSlot[]>, pkgIds: readonly number[]) {
  return new Map([...targets].map(([root, slots]) => {
    const chosen = slots.length > 1 ? slots.filter((s) => pkgIds.includes(s.pkgId)) : slots;
    if (slots.length > 1 && chosen.length !== 1) {
      const list = slots.map((s) => `${s.pkgId} (${s.pckName})`).join(', ');
      throw new Error(`Several open packages have the folder ${root}: give one of them in pkgIds: ${list}`);
    }
    return [root, chosen[0] as PackageSlot | undefined];
  }));
}

/** A copied model converted for the packages that it will be pasted into. */
interface PreparedPaste {
  copied: CopiedModel;
  /** Path of the model itself. */
  path: string;
  patch: Blob;
  targets: ReadonlyMap<string, PackageSlot | undefined>;
  report: object;
}

/** The part of pasting that does not depend on the edits of the packages. */
export async function preparePaste(
  wasm: AutoangelModule,
  copied: CopiedModel,
  { versions, pkgIds }: { versions: AgentVersions; pkgIds: readonly number[] },
  originals: Originals,
  signal: AbortSignal,
): Promise<PreparedPaste> {
  const picked = toVersions(versions);
  using patch = wasm.Patch.parse(new Uint8Array(await copied.patch.arrayBuffer()));
  const targets = chooseTargets(findTargets(patch, editPackages(originals, NO_CHANGES)), pkgIds);
  // Packages of another client may be open too.
  const slots = [...new Set([...targets.values()].filter((slot) => slot !== undefined))];

  const files = await readCopiedFiles(wasm, copied.patch);
  const newest = newestVersions(files);
  const detected = await detectVersions(slots, originals.getFile, signal);
  const saved = savedVersions(slots);
  const pasted = pasteTargets(newest, { picked, saved, detected });
  const conversions = convertFiles(wasm, files, pasted);
  return {
    copied,
    path: [...files.keys()][0],
    patch: await createPastePatch(wasm, copied, files, conversions),
    targets,
    report: {
      versions: describeVersions(newest, { detected, chosenByUser: saved, pasted }),
      ...describeConversions(conversions),
    },
  };
}

export async function planPaste(
  wasm: AutoangelModule,
  { copied, path, patch: blob, targets, report }: PreparedPaste,
  /** Paths of existing files to replace. */
  replace: readonly string[],
  packages: EditedPackages,
  signal: AbortSignal,
): Promise<ModelPlan> {
  using patch = wasm.Patch.parse(new Uint8Array(await blob.arrayBuffer()));
  const planned = await planPatch(patch, packages, targets, signal);
  const { applied, skipped } = chooseFiles(planned, new Set(replace.map(normalizePath)));
  return {
    title: patchStepTitle('Pasted', copied.name, skipped.length),
    files: applied.map((f) => f.step),
    report: {
      model: { pkgId: targets.get(rootOf(path))?.pkgId, path },
      files: applied.length,
      alreadyThere: planned.filter((f) => f.outcome === 'done').length,
      conflicts: skipped.flatMap((f) => (f.outcome === 'conflict' ? [f.path] : [])),
      impossible: skipped.flatMap((f) => (f.outcome === 'impossible' ? [{ path: f.path, reason: f.reason }] : [])),
      ...report,
      missing: copied.missing,
      unparsed: copied.unparsed,
    },
  };
}

export async function planConversion(
  wasm: AutoangelModule,
  { pkgId, path }: { pkgId: number; path: string },
  versions: AgentVersions,
  packages: EditedPackages,
  signal: AbortSignal,
): Promise<ModelPlan> {
  const targets = toVersions(versions);
  const { pathIndex, getFile } = packages;
  const view = viewPackages(() => pathIndex, (p) => {
    signal.throwIfAborted();
    return getFile(packageOf(pathIndex, p, pkgId).pkgId, p);
  });
  const { files, missing, unparsed } = await collectDependencies(wasm, path, view);
  const newest = newestVersions(files);
  const conversions = convertFiles(wasm, files, targets);
  const converted = convertedFiles(conversions);
  return {
    title: conversionTitle(converted.size, path),
    files: toStepFiles(converted, packages, pkgId),
    report: {
      versions: describeVersions(newest, { convertedTo: targets }),
      ...describeConversions(conversions),
      missing: missing.map(({ candidates }) => candidates[0]),
      unparsed,
    },
  };
}
