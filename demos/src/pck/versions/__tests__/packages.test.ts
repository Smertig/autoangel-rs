// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PackageSlot } from '../../usePackageSlots';
import { detectVersions } from '../detect';
import { modelsUsing } from '../modelsUsing';
import { clearSavedVersions, moveSavedVersions, savedVersions, saveVersions } from '../saved';

const slot = (pkgId: number, fileId: string, fileList: string[]) =>
  ({ pkgId, fileId, fileList }) as PackageSlot;
const { signal } = new AbortController();

describe('detectVersions', () => {
  it('reads a sample from the whole package, once', async () => {
    const files = Array.from({ length: 5000 }, (_, i) => `gfx/${i}.gfx`);
    // Newer files are at the end, one cannot be read.
    const getFile = vi.fn(async (_: number, path: string) => {
      const i = Number(path.slice(4, -4));
      if (i === 0) throw new Error('broken');
      return new TextEncoder().encode(`MOXTVersion: ${i > 4900 ? 103 : 58}\r\n`);
    });
    const slots = [slot(1, 'sampled', files), slot(2, 'none', ['a.txt'])];
    expect(await detectVersions(slots, getFile, signal)).toEqual({ '.gfx': 103 });
    expect(getFile).toHaveBeenCalledTimes(400);
    await detectVersions(slots, getFile, signal);
    expect(getFile).toHaveBeenCalledTimes(400);
  });
});

describe('saved versions', () => {
  beforeEach(clearSavedVersions);
  const gfx = slot(1, 'gfx', ['gfx/a.gfx']);
  const models = slot(2, 'models', ['models/a.ecm']);

  it('are of the packages that have files of the format', () => {
    saveVersions([gfx, models], { '.gfx': 110, '.ecm': 70 });
    expect(savedVersions([gfx, models])).toEqual({ '.gfx': 110, '.ecm': 70 });
    expect(savedVersions([gfx])).toEqual({ '.gfx': 110 });
    saveVersions([gfx, models], { '.gfx': null });
    expect(savedVersions([gfx, models])).toEqual({ '.ecm': 70 });
  });

  it('ignore what is not a version', () => {
    localStorage.setItem('demos:pckVersions', '{"gfx":{".gfx":"bad",".ecm":70}}');
    expect(savedVersions([gfx])).toEqual({ '.ecm': 70 });
    localStorage.setItem('demos:pckVersions', '7');
    expect(savedVersions([gfx])).toEqual({});
    saveVersions([gfx], { '.gfx': 110 });
    expect(savedVersions([gfx])).toEqual({ '.gfx': 110 });
  });

  it('follow a replaced package', () => {
    saveVersions([gfx], { '.gfx': 110 });
    moveSavedVersions('gfx', 'new');
    expect(savedVersions([gfx])).toEqual({});
    expect(savedVersions([slot(3, 'new', [])])).toEqual({ '.gfx': 110 });
  });
});

it('finds models that use a file through others', () => {
  const edges: Record<string, string[]> = {
    'a.stck': ['a.smd'],
    'a.smd': ['one.ecm', 'two.ecm', 'one.ecm'],
    'one.ecm': ['parent.ecm'],
    'x.gfx': ['y.gfx'],
    'y.gfx': ['x.gfx'],
  };
  const getIncoming = (path: string) => (edges[path] ?? []).map((fromPath) => ({ fromPath }));
  expect(modelsUsing('a.stck', getIncoming)).toEqual(['one.ecm', 'two.ecm']);
  expect(modelsUsing('x.gfx', getIncoming)).toEqual([]);
});
