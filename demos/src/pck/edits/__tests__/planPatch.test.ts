import { beforeAll, describe, expect, it } from 'vitest';
import { Patch, PatchBuilder, initSync } from 'autoangel';
import wasmData from 'autoangel/autoangel_bg.wasm?url&inline';
import type { PackageSlot } from '../../usePackageSlots';
import { findTargets, planPatch } from '../planPatch';
import { NO_CHANGES, type Changes } from '../types';

beforeAll(async () => {
  initSync({ module: await (await fetch(wasmData)).arrayBuffer() });
});

const bytes = (text: string) => new TextEncoder().encode(text);
const TEXT = 'one\ntwo\nthree\nfour\nfive\nsix\nseven\neight\nnine\n';
const BINARY = '\0binary';

/** A patch of `[path, before, after]`. */
async function makePatch(...files: [string, string | undefined, string | undefined][]): Promise<Patch> {
  const builder = new PatchBuilder();
  const content = (text: string | undefined) => (text === undefined ? undefined : bytes(text));
  const parts = files.map(([path, before, after]) =>
    builder.addFile(path, content(before), content(after)) as Uint8Array<ArrayBuffer>);
  const patch = new Blob([builder.header(), ...parts]);
  return Patch.parse(new Uint8Array(await patch.arrayBuffer()));
}

/**
 * Plan for packages given as path → contents, with `fileId`s `0`, `1`, … Of several packages with
 * the same root folder, the patch is for the last one.
 */
async function plan(patch: Patch, packages: Record<string, string>[], changes: Changes = NO_CHANGES) {
  const slots = packages.map((files, pkgId) =>
    ({ pkgId, fileId: String(pkgId), fileList: Object.keys(files) }) as PackageSlot);
  const pathIndex = new Map<string, { pkgId: number }[]>();
  for (const { pkgId, fileList } of slots) {
    for (const p of fileList) pathIndex.set(p, [...(pathIndex.get(p) ?? []), { pkgId }]);
  }
  const getFile = async (pkgId: number, path: string) => bytes(packages[pkgId][path]);
  const edited = { slots, pathIndex, changes, getFile };
  const targets = new Map([...findTargets(patch, edited)].map(([root, found]) => [root, found.at(-1)]));
  const files = await planPatch(patch, edited, targets, new AbortController().signal);
  return Promise.all(files.map(async (f) => {
    const change = 'step' in f ? f.step.change : undefined;
    return {
      status: f.status,
      outcome: f.outcome,
      fileId: 'step' in f ? f.step.fileId : undefined,
      reason: 'reason' in f ? f.reason : undefined,
      change: change && (change.status === 'deleted'
        ? 'deleted'
        : `${change.status}: ${await change.content.text()}`),
    };
  }));
}

describe('planPatch', () => {
  it('changes files that are as the patch expects', async () => {
    const patch = await makePatch(['a/new.bin', undefined, BINARY], ['a/old', 'x', undefined], ['A/Text.txt', 'x\n', 'y\n']);
    expect(await plan(patch, [{ 'b/x': '' }, { 'a/old': 'x', 'a/text.txt': 'x\n' }])).toMatchObject([
      { status: 'added', outcome: 'ready', fileId: '1', change: `added: ${BINARY}` },
      { status: 'deleted', outcome: 'ready', fileId: '1', change: 'deleted' },
      { status: 'modified', outcome: 'ready', fileId: '1', change: 'modified: y\n' },
    ]);
  });

  it('has nothing to do with files that are as after the patch', async () => {
    const patch = await makePatch(['a/new', undefined, 'x'], ['a/old', 'x', undefined], ['a/text', 'x', 'y']);
    expect((await plan(patch, [{ 'a/new': 'x', 'a/text': 'y' }])).map((f) => f.outcome))
      .toEqual(['done', 'done', 'done']);
  });

  it('asks before overwriting or deleting a different file', async () => {
    const patch = await makePatch(['a/new', undefined, 'x'], ['a/old', 'x', undefined]);
    expect(await plan(patch, [{ 'a/new': 'mine', 'a/old': 'mine' }])).toMatchObject([
      { outcome: 'conflict', change: 'modified: x' },
      { outcome: 'conflict', change: 'deleted' },
    ]);
  });

  it('keeps other changes of a text, and refuses a different or missing file', async () => {
    const mine = TEXT.replace('nine', 'mine');
    const patch = await makePatch(
      ['a/text', TEXT, TEXT.replace('two', 'TWO')],
      ['a/other', TEXT, TEXT.replace('two', 'TWO')],
      ['a/binary', BINARY, `${BINARY}!`],
      ['a/missing', 'x', 'y'],
      ['c/new', undefined, 'x'],
    );
    expect(await plan(patch, [{ 'a/text': mine, 'a/other': 'mine', 'a/binary': `${BINARY}?` }])).toMatchObject([
      { outcome: 'ready', change: `modified: ${mine.replace('two', 'TWO')}` },
      { outcome: 'impossible', reason: 'The lines changed by the patch are different in the file' },
      { outcome: 'impossible', reason: 'The file is not the one the patch was made for' },
      { outcome: 'impossible', reason: 'The file is missing' },
      { outcome: 'impossible', reason: 'No open package has the folder c/' },
    ]);
  });

  it('changes only the chosen one of packages with the same root folder', async () => {
    const patch = await makePatch(['a/text', 'x', 'y'], ['a/new', undefined, 'z']);
    expect(await plan(patch, [{ 'a/text': 'x' }, { 'a/text': 'mine' }])).toMatchObject([
      { outcome: 'impossible' },
      { outcome: 'ready', fileId: '1', change: 'added: z' },
    ]);
  });

  it('puts files back into a package they all were deleted from', async () => {
    const changes: Changes = new Map([['0', new Map([['a/text', { status: 'deleted' }]])]]);
    const patch = await makePatch(['a/text', undefined, 'x']);
    expect(await plan(patch, [{}, { 'b/z': '' }], changes))
      .toMatchObject([{ outcome: 'ready', fileId: '0', change: 'modified: x' }]);
  });

  it('refuses paths that differ only in case', async () => {
    const patch = await makePatch(['a/X', undefined, 'x'], ['a/x', undefined, 'y']);
    await expect(plan(patch, [{ 'a/z': '' }])).rejects.toThrow('changes a/x twice');
  });

  it('continues earlier edits', async () => {
    const content = new Blob(['x']);
    const changes: Changes = new Map([['0', new Map([
      ['a/mine', { status: 'added', content }],
      ['a/deleted', { status: 'deleted' }],
    ])]]);
    const patch = await makePatch(['a/mine', 'x', undefined], ['a/deleted', undefined, 'y']);
    expect(await plan(patch, [{ 'a/z': '', 'a/mine': 'x' }], changes)).toMatchObject([
      { outcome: 'ready', change: null },
      { outcome: 'ready', change: 'modified: y' },
    ]);
  });
});
