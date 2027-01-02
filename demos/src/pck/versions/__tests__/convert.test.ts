import * as wasm from 'autoangel';
import { beforeAll, describe, expect, it } from 'vitest';
import wasmData from 'autoangel/autoangel_bg.wasm?url&inline';
import effectData from '../../../../../test_data/gfx/particle_point.gfx?url&inline';
import { convertFiles, withConverted } from '../convert';
import { FORMATS, newestVersions, readVersion } from '../formats';

/** Version 103. */
let EFFECT: Uint8Array<ArrayBuffer>;

beforeAll(async () => {
  wasm.initSync({ module: await (await fetch(wasmData)).arrayBuffer() });
  EFFECT = new Uint8Array(await (await fetch(effectData)).arrayBuffer());
  files.set('gfx/new.gfx', EFFECT);
});

const text = (content: string) => new TextEncoder().encode(content);
const binary = (magic: string, version: number) =>
  new Uint8Array([...text(magic), version, 0, 0, 0, ...new Uint8Array(40)]);

const files = new Map([
  ['gfx/new.gfx', new Uint8Array()],
  ['gfx/old.gfx', text('MOXTVersion: 90\r\n')],
  ['gfx/broken.gfx', text('MOXTVersion: 124\r\nnonsense')],
  ['models/a.ecm', text('MOXTVersion: 71\r\n')],
  ['gfx/a.dds', text('MOXTVersion: 200\r\n')],
]);

describe('readVersion', () => {
  it('reads headers of text and binary files', () => {
    expect(readVersion(EFFECT)).toBe(103);
    expect(readVersion(binary('MOXBIKSA', 101))).toBe(101);
    expect(readVersion(binary('DMSA', 9))).toBe(9);
    expect(readVersion(binary('MOXBKCTS', 2))).toBe(2);
  });

  it('does not take other contents for a version', () => {
    expect(readVersion(text('another doll'))).toBeNull();
    expect(readVersion(text('IKSA'))).toBeNull();
    expect(readVersion(new Uint8Array())).toBeNull();
  });
});

describe('convertFiles', () => {
  it('converts only files newer than the target of their format', () => {
    const result = convertFiles(wasm, files, { '.gfx': 95 });
    expect(result.map(({ path, from, to }) => [path, from, to])).toEqual([
      ['gfx/new.gfx', 103, 95], ['gfx/broken.gfx', 124, 95],
    ]);
    expect(result[1]).toHaveProperty('error');

    const all = withConverted(files, result);
    expect([...all].map(([path, data]) => [path, readVersion(data)])).toEqual([
      ['gfx/new.gfx', 95], ['gfx/old.gfx', 90], ['gfx/broken.gfx', 124], ['models/a.ecm', 71], ['gfx/a.dds', 200],
    ]);
  });

  it('offers only versions that the library converts to', () => {
    for (const { ext, convertsTo, convert } of FORMATS) {
      expect(convertsTo).toEqual([...convertsTo].sort((a, b) => b - a));
      if (ext !== '.gfx') continue;
      for (const version of convertsTo) {
        using result = convert(wasm, EFFECT, version);
        expect(readVersion(result.data)).toBe(Math.min(version, 103));
      }
    }
  });

  it('finds the newest version of each format', () => {
    expect(newestVersions(files)).toEqual({ '.gfx': 124, '.ecm': 71 });
  });
});
