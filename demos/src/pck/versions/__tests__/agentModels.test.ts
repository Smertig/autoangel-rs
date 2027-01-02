import * as autoangel from 'autoangel';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import wasmData from 'autoangel/autoangel_bg.wasm?url&inline';
import { createPatch } from '@shared/util/create-patch';
import effectData from '../../../../../test_data/gfx/particle_point.gfx?url&inline';
import type { AutoangelModule } from '../../../types/autoangel';
import { NO_CHANGES, type Changes, type FileChange } from '../../edits/types';
import { editPackages, type Originals } from '../../edits/editedPackages';
import type { PackageSlot } from '../../usePackageSlots';
import { planConversion, planPaste, preparePaste, type AgentVersions } from '../agentModels';
import { readVersion } from '../formats';

const wasm = autoangel as unknown as AutoangelModule;
const { signal } = new AbortController();
const text = (content: string) => new TextEncoder().encode(content);

/** Version 103. */
let EFFECT: Uint8Array;
let copiedFiles: Record<string, Uint8Array>;

beforeAll(async () => {
  autoangel.initSync({ module: await (await fetch(wasmData)).arrayBuffer() });
  EFFECT = new Uint8Array(await (await fetch(effectData)).arrayBuffer());
  copiedFiles = { 'models/a.ecm': text('model'), 'gfx/a.gfx': EFFECT, 'gfx/a.dds': text('image'), 'sfx/a.wav': text('roar') };
});
afterEach(() => vi.unstubAllGlobals());

/** Packages by `pkgId`, as path → contents. */
function open(name: string, packages: Record<string, Uint8Array>[]): Originals {
  return {
    slots: packages.map((files, pkgId) => ({
      pkgId, fileId: `${name}${pkgId}`, pckName: `${pkgId}.pck`, fileList: Object.keys(files), fileCount: 0,
    }) as PackageSlot),
    getFile: async (pkgId, path) => packages[pkgId][path],
  };
}

async function paste(
  originals: Originals,
  { versions = {}, replace = [], pkgIds = [], current = NO_CHANGES }:
  { versions?: AgentVersions; replace?: string[]; pkgIds?: number[]; current?: Changes } = {},
) {
  const copied = {
    name: 'a.ecm',
    fileCount: 4,
    patch: await createPatch(wasm, Object.entries(copiedFiles).map(([path, data]) =>
      ({ path, before: null, after: async () => data })), ''),
    missing: ['gfx/lost.dds'],
    unparsed: [],
    expiresAt: 0,
  };
  const prepared = await preparePaste(wasm, copied, { versions, pkgIds }, originals, signal);
  const plan = await planPaste(wasm, prepared, replace, editPackages(originals, current), signal);
  const gfx = plan.files.find((f) => f.path === 'gfx/a.gfx')?.change;
  return {
    ...plan,
    paths: plan.files.map((f) => f.path),
    gfxVersion: gfx && 'content' in gfx ? readVersion(new Uint8Array(await gfx.content.arrayBuffer())) : null,
  };
}

const OLD_EFFECT = text('MOXTVersion: 95\r\n');

it('pastes in versions of the packages, and tells what is skipped', async () => {
  const originals = open('old', [
    { 'models/z': text('') }, { 'gfx/old.gfx': OLD_EFFECT, 'gfx/a.dds': text('other') },
  ]);
  const { title, paths, gfxVersion, report } = await paste(originals);
  expect(title).toBe('Pasted a.ecm \u00b7 2 skipped');
  expect(paths).toEqual(['models/a.ecm', 'gfx/a.gfx']);
  expect(gfxVersion).toBe(95);
  expect(report).toMatchObject({
    model: { pkgId: 0, path: 'models/a.ecm' },
    files: 2,
    conflicts: ['gfx/a.dds'],
    impossible: [{ path: 'sfx/a.wav', reason: expect.stringContaining('No open package') }],
    versions: { gfx: { newest: 103, detected: 95, pasted: 95 } },
    converted: 1,
    failed: [],
    missing: ['gfx/lost.dds'],
  });
  expect((await paste(originals, { replace: ['GFX\\a.dds'] })).paths).toContain('gfx/a.dds');
});

it('takes versions of the agent, or else those chosen by the user', async () => {
  const originals = open('chosen', [{ 'models/z': text('') }, { 'gfx/old.gfx': OLD_EFFECT }]);
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ chosen1: { '.gfx': 99 } }) });
  expect((await paste(originals)).gfxVersion).toBe(99);
  expect((await paste(originals, { versions: { gfx: 103 } })).gfxVersion).toBe(103);
  await expect(paste(originals, { versions: { gfx: 1 } })).rejects.toThrow('only to 58 or newer');
  await expect(paste(originals, { versions: { dds: 1 } })).rejects.toThrow('Unknown format: dds');
});

it('asks which of packages with the same folder to paste into, and takes versions only of that one', async () => {
  const originals = open('two', [{ 'models/z': text('') }, { 'gfx/new.gfx': EFFECT }, { 'gfx/old.gfx': OLD_EFFECT }]);
  await expect(paste(originals)).rejects.toThrow('folder gfx/: give one of them in pkgIds: 1 (1.pck), 2 (2.pck)');
  const { files, gfxVersion } = await paste(originals, { pkgIds: [2] });
  expect(gfxVersion).toBe(95);
  expect(files.find((f) => f.path === 'gfx/a.gfx')?.fileId).toBe('two2');
});

it('pastes on top of the edits', async () => {
  const originals = open('edited', [{ 'models/z': text('') }, { 'gfx/a.dds': text('other') }]);
  const current: Changes = new Map<string, Map<string, FileChange>>([
    ['edited0', new Map([['models/a.ecm', { status: 'added', content: new Blob(['model']) }]])],
    ['edited1', new Map([['gfx/a.dds', { status: 'deleted' }]])],
  ]);
  const { files, report } = await paste(originals, { current });
  expect(files.map(({ path, change }) => [path, change?.status])).toEqual([['gfx/a.gfx', 'added'], ['gfx/a.dds', 'modified']]);
  expect(report).toMatchObject({ alreadyThere: 1, conflicts: [] });
});

it('converts a model as it is after the edits, in the package it is from', async () => {
  const original = { 'gfx/a.gfx': text('broken') };
  const originals = open('convert', [original, original]);
  const current: Changes = new Map([
    ['convert1', new Map([['gfx/a.gfx', { status: 'modified', content: new Blob([EFFECT as Uint8Array<ArrayBuffer>]) }]])],
  ]);
  const plan = await planConversion(
    wasm, { pkgId: 1, path: 'gfx/a.gfx' }, { gfx: 95 }, editPackages(originals, current), signal,
  );
  expect(plan.title).toBe('Converted 1 file for a.gfx');
  expect(plan.files).toMatchObject([{ fileId: 'convert1', path: 'gfx/a.gfx', change: { status: 'modified' } }]);
  expect(plan.report).toMatchObject({ versions: { gfx: { newest: 103, convertedTo: 95 } }, converted: 1 });
});

it('stops reading a model after the call has ended', async () => {
  const abort = new AbortController();
  const originals = open('slow', [{ 'gfx/a.gfx': EFFECT, 'gfx/textures/a.dds': text('') }]);
  const getFile = vi.fn(async (pkgId: number, path: string) => {
    abort.abort();
    return originals.getFile(pkgId, path);
  });
  const model = { pkgId: 0, path: 'gfx/a.gfx' };
  const packages = editPackages({ ...originals, getFile }, NO_CHANGES);
  await planConversion(wasm, model, { gfx: 95 }, packages, abort.signal).catch(() => {});
  await expect(planConversion(wasm, model, { gfx: 95 }, packages, abort.signal)).rejects.toThrow(/abort/);
  expect(getFile).toHaveBeenCalledTimes(1);
});
