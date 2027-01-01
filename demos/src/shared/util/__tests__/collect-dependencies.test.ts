import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPackageView } from '@shared/package';
import { normalizePath } from '../path';
import { collectDependencies } from '../collect-dependencies';

const gfx = (...names: string[]) => names.map((fx_file_path) => ({ event_type: 100, fx_file_path, other_fx_file_paths: [] as string[] }));
const sound = (name: string, ...others: string[]) => ({ event_type: 101, fx_file_path: name, other_fx_file_paths: others });

/** Parsers that take the parsed value from the file itself, stored as JSON. */
const parse = (data: Uint8Array) => JSON.parse(new TextDecoder().decode(data));
const wasm = {
  EcmModel: {
    parse: (data: Uint8Array) => {
      const { smd = '', skins = [], children = [], events = [], coGfx = [], physics } = parse(data);
      return {
        skinModelPath: smd,
        physFileName: physics,
        additionalSkins: skins,
        childCount: children.length,
        getChild: (i: number) => ({ path: children[i] }),
        coGfxCount: coGfx.length,
        getCoGfx: (i: number) => coGfx[i],
        combineActionCount: 1,
        combineActionEventCount: () => events.length,
        getEvent: (_: number, e: number) => events[e],
        [Symbol.dispose]() {},
      };
    },
  },
  parseSmd: (data: Uint8Array) => ({ skeleton_path: '', skin_paths: [], actions: [], ...parse(data) }),
  Skin: { parse: (data: Uint8Array) => ({ ...parse(data), [Symbol.dispose]() {} }) },
  parseGfx: (data: Uint8Array) => ({ elements: parse(data) }),
} as any;

async function collect(contents: Record<string, unknown>, model = 'models/a/a.ecm') {
  const files = new Map(Object.entries(contents));
  const report = await collectDependencies(wasm, model, createPackageView({
    getData: async (p) => new TextEncoder().encode(
      typeof files.get(p) === 'string' ? files.get(p) as string : JSON.stringify(files.get(p)),
    ),
    // Archives keep the case of their paths.
    resolve: (p) => [...files.keys()].find((f) => normalizePath(f) === normalizePath(p)) ?? null,
    list: (prefix) => [...files.keys()].filter((p) => p.startsWith(normalizePath(prefix))),
  }));
  return { ...report, paths: [...report.files.keys()].sort() };
}

describe('collectDependencies', () => {
  beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });

  it('follows the model through skins, animations and child models', async () => {
    const contents = {
      'models/a/a.ecm': { smd: 'a.SMD', skins: ['Models\\b\\extra.ski'], children: ['Models\\b\\b.ecm'] },
      'models/a/a.smd': { skeleton_path: 'a.bon', skin_paths: ['a.ski'], actions: [{ tck_file: 'go.stck' }] },
      'models/a/a.bon': '',
      'models/a/a.ski': { textures: ['skin.dds'] },
      'models/a/textures/skin.dds': '',
      'models/a/tcks_a/go.stck': '',
      'models/a/tcks_a/unlisted.stck': '',
      'models/b/extra.ski': { textures: [] },
      // Refers back to its parent and has a skin it doesn't name.
      'models/b/b.ecm': { smd: 'b.smd', children: ['Models\\a\\a.ecm'] },
      'models/b/b.smd': {},
      'models/b/b.ski': { textures: [] },
    };
    const { paths, missing, unparsed } = await collect({ ...contents, 'models/a/other.ecm': {} });
    expect(paths).toEqual(Object.keys(contents).sort());
    expect({ missing, unparsed }).toEqual({ missing: [], unparsed: [] });
  });

  it('takes the whole animation directory the SMD names', async () => {
    const { paths } = await collect({
      'models/a/a.ecm': { smd: 'a.smd' },
      'models/a/a.smd': { tcks_dir: 'Tcks_x' },
      'models/a/tcks_x/go.stck': '',
      'models/a/tcks_x/notes.txt': '',
      'models/a/tcks_x2/other.stck': '',
    });
    expect(paths).toEqual(['models/a/a.ecm', 'models/a/a.smd', 'models/a/tcks_x/go.stck']);
  });

  it('follows effects to textures, nested effects, models and sounds', async () => {
    const contents = {
      'models/a/a.ecm': { smd: 'a.smd', coGfx: gfx('glow.gfx'), events: [...gfx('hit.gfx'), sound('hit.wav', 'hit2.wav')] },
      'models/a/a.smd': {},
      'gfx/glow.gfx': [{ tex_file: 'glow.dds', body: {} }],
      'gfx/textures/glow.dds': '',
      'gfx/hit.gfx': [
        { body: { kind: 'container', gfx_path: 'sub\\ring.gfx' } },
        { body: { kind: 'model', model_path: 'rock\\rock.smd' } },
        { body: { kind: 'ec_model', ecm_path: 'GFX\\Models\\fox\\fox.ecm' } },
        { body: { kind: 'sound', paths: ['one.wav', 'two.wav'] } },
      ],
      'gfx/models/fox/fox.ecm': {},
      'gfx/sub/ring.gfx': [{ body: { kind: 'container', gfx_path: 'hit.gfx' } }],
      'gfx/models/rock/rock.smd': { skin_paths: ['rock.ski'] },
      'gfx/models/rock/rock.ski': { textures: ['rock.dds'] },
      'gfx/models/rock/tex_rock/rock.dds': '',
      'sfx/hit.wav': '',
      'sfx/hit2.wav': '',
      'sfx/one.wav': '',
      'sfx/two.wav': '',
    };
    const { paths, missing } = await collect(contents);
    expect(paths).toEqual(Object.keys(contents).sort());
    expect(missing).toEqual([]);
  });

  it('takes files of physics without reporting missing ones', async () => {
    const model = {
      'Models/A/a.ECM': { physics: 'Body.mphy', skins: ['a.ski'], events: gfx('wind.gfx') },
      'Models/A/a.SKI': { textures: [] },
      'gfx/Wind.GFX': [],
    };
    const physics = { 'Models/A/body.mphy': '', 'Models/A/a.sphy': '', 'gfx/Wind.gphy': '' };

    const full = await collect({ ...model, ...physics });
    expect(full.paths).toEqual(Object.keys({ ...model, ...physics }).sort());

    const { paths, missing } = await collect(model);
    expect(paths).toEqual(Object.keys(model).sort());
    expect(missing).toEqual([]);
  });

  it('lists each missing file once with everything that refers to it', async () => {
    const { paths, missing } = await collect({
      'models/a/a.ecm': { smd: 'a.smd', children: ['b.ecm'], events: gfx('lost.gfx', 'lost.gfx') },
      'models/a/a.smd': { skin_paths: ['a.ski'], actions: [{ tck_file: 'lost.stck' }] },
      'models/a/a.ski': { textures: ['lost.dds'] },
      'models/a/b.ecm': { events: gfx('Lost.gfx') },
    });
    expect(paths).toHaveLength(4);
    expect(missing).toHaveLength(3);
    expect(missing).toEqual(expect.arrayContaining([
      { candidates: ['gfx/lost.gfx'], referencedBy: ['models/a/a.ecm', 'models/a/b.ecm'] },
      { candidates: ['models/a/tcks_a/lost.stck'], referencedBy: ['models/a/a.smd'] },
      {
        candidates: ['models/a/textures/lost.dds', 'models/a/tex_a/lost.dds', 'models/a/lost.dds'],
        referencedBy: ['models/a/a.ski'],
      },
    ]));
  });

  it('keeps a file that fails to parse and reports it', async () => {
    const { paths, unparsed } = await collect({
      'models/a/a.ecm': { events: gfx('broken.gfx') },
      'gfx/broken.gfx': 'not json',
    });
    expect(paths).toEqual(['gfx/broken.gfx', 'models/a/a.ecm']);
    expect(unparsed).toEqual(['gfx/broken.gfx']);
  });
});
