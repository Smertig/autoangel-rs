import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PackageSlot } from '../../usePackageSlots';
import { planChanges, readContents, type AgentChange } from '../agentChanges';
import type { FileChange } from '../types';

const slot = {
  pkgId: 1, fileId: 'models', pckName: 'models.pck', fileList: ['models/a.ecm', 'models/b.ski', 'models/gone.txt'],
} as PackageSlot;
const current = new Map([['models', new Map<string, FileChange>([
  ['models/new.dds', { status: 'added', content: new Blob(['new']) }],
  ['models/gone.txt', { status: 'deleted' }],
])]]);
const getFile = async (_: number, path: string) => new TextEncoder().encode(`contents of ${path}`);

async function plan(changes: object[]) {
  const full = changes.map((change) => ({ pkgId: 1, ...change })) as AgentChange[];
  const files = await planChanges(
    full, await readContents(full, new AbortController().signal), current, { slots: [slot], getFile },
  );
  return Object.fromEntries(await Promise.all(files.map(async ({ path, change }) => [
    path, change && [change.status, 'content' in change ? await change.content.text() : null],
  ])));
}

afterEach(() => vi.unstubAllGlobals());

describe('planChanges', () => {
  it('compares written, deleted and renamed files with the original archive', async () => {
    expect(await plan([
      { action: 'write', path: 'Models\\A.ecm', text: 'x' },
      { action: 'write', path: 'models/gone.txt', text: 'back' },
      { action: 'write', path: 'models/c.txt', text: '狮子' },
      { action: 'rename', path: 'models/b.ski', newPath: 'models/sub/b.ski' },
      { action: 'rename', path: 'models/new.dds', newPath: 'models/newer.dds' },
    ])).toEqual({
      'models/a.ecm': ['modified', 'x'],
      'models/gone.txt': ['modified', 'back'],
      'models/c.txt': ['added', '狮子'],
      'models/sub/b.ski': ['added', 'contents of models/b.ski'],
      'models/b.ski': ['deleted', null],
      'models/newer.dds': ['added', 'new'],
      'models/new.dds': null,
    });
  });

  it.each([
    ['another root folder', [{ action: 'write', path: 'gfx/a.gfx', text: '' }], /must start with models\//],
    ['a missing file', [{ action: 'delete', path: 'models/gone.txt' }], /File not found in models.pck/],
    ['a taken name', [{ action: 'rename', path: 'models/a.ecm', newPath: 'models/b.ski' }], /already exists/],
    ['a file changed twice', [
      { action: 'write', path: 'models/a.ecm', text: '' }, { action: 'delete', path: 'models/a.ecm' },
    ], /changed twice/],
    ['an unknown package', [{ pkgId: 5, action: 'delete', path: 'models/a.ecm' }], /Unknown package: 5/],
    ['no contents', [{ action: 'write', path: 'models/a.ecm' }], /either text or url/],
  ])('refuses %s', async (_, changes, error) => {
    await expect(plan(changes)).rejects.toThrow(error);
  });

  it('takes contents from a server, but not its error pages', async () => {
    const change = { action: 'write', path: 'models/a.ecm', url: 'http://127.0.0.1/a' };
    vi.stubGlobal('fetch', vi.fn(async () => new Response('served')));
    expect(await plan([change])).toEqual({ 'models/a.ecm': ['modified', 'served'] });
    vi.stubGlobal('fetch', vi.fn(async () => new Response('no', { status: 404 })));
    await expect(plan([change])).rejects.toThrow(/HTTP 404/);
  });
});
