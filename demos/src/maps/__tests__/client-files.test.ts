import { describe, expect, it } from 'vitest';
import { findClientFiles, readClientFolder } from '../client-files';

function file(path: string): File {
  const result = new File([], path.split('/').pop()!);
  Object.defineProperty(result, 'webkitRelativePath', { value: path });
  return result;
}

const mapFiles = (folder: string, name: string) =>
  ['trn2', 'ecwld', 'ecbsd', 't2bk'].map((ext) => file(`${folder}/${name}.${ext}`));

describe('findClientFiles', () => {
  it('finds maps in numeric order, whichever parent folder was picked', () => {
    for (const root of ['element/maps', 'client/element/Maps', 'maps']) {
      const { maps } = findClientFiles([
        ...mapFiles(`${root}/a10`, 'a10'),
        ...mapFiles(`${root}/A2`, 'A2'),
      ]);
      expect([...maps.keys()]).toEqual(['a2', 'a10']);
      expect([...maps.get('a2')!.keys()]).toContain('a2.t2bk');
    }
  });

  it('takes the data of sub-terrains', () => {
    const { maps } = findClientFiles([
      ...mapFiles('element/maps/a1', 'a1'), file('element/maps/a1/BSData/1.dat'),
    ]);
    expect([...maps.keys()]).toEqual(['a1']);
    expect(maps.get('a1')!.has('bsdata/1.dat')).toBe(true);
  });

  it('skips folders without a complete map', () => {
    expect(findClientFiles([file('element/maps/x/x.trn2')]).maps.size).toBe(0);
  });

  it('takes only the archives maps need, with their parts', () => {
    const { packages } = findClientFiles(
      ['litmodels.pck', 'litmodels.pkx', 'Building.pck', 'trees.pck', 'grasses.pck', 'models.pck', 'gfx.pck', 'shaders.pck'].map((name) =>
        file(`element/${name}`),
      ),
    );
    expect(packages.map((p) => [p.stem, p.pkxFiles.length])).toEqual([
      ['building', 0],
      ['gfx', 0],
      ['grasses', 0],
      ['litmodels', 1],
      ['models', 0],
      ['trees', 0],
    ]);
  });
});

type Tree = { [name: string]: Tree | null };

/** A folder on the disk; files are `null`. */
function folder(name: string, tree: Tree): FileSystemDirectoryHandle {
  return {
    kind: 'directory',
    name,
    async *values() {
      for (const [child, own] of Object.entries(tree)) {
        yield own ? folder(child, own) : { kind: 'file', name: child, getFile: async () => new File([], child) };
      }
    },
  } as unknown as FileSystemDirectoryHandle;
}

describe('readClientFolder', () => {
  const mapTree = (name: string): Tree => ({
    [`${name}.trn2`]: null, [`${name}.ecwld`]: null, [`${name}.ecbsd`]: null, BSData: { '1.dat': null },
  });
  const element: Tree = {
    Maps: { a10: mapTree('a10'), A2: mapTree('A2') },
    'Trees.pck': null, 'trees.pkx': null, 'shaders.pck': null,
    textures: { 'loose.pck': null },
  };

  it('finds maps and archives in element or its parent, and tells how many maps are read', async () => {
    for (const root of [folder('game', element), folder('client', { Element: element })]) {
      const progress: number[][] = [];
      const { maps, packages } = await readClientFolder(root, (...read) => progress.push(read));
      expect([...maps.keys()]).toEqual(['a2', 'a10']);
      expect(maps.get('a2')!.has('bsdata/1.dat')).toBe(true);
      expect(packages.map((p) => [p.stem, p.pkxFiles.length])).toEqual([['trees', 1]]);
      expect(progress).toEqual([[0, 2], [1, 2]]);
    }
  });

  it('takes the folder of maps itself', async () => {
    const { maps } = await readClientFolder(folder('maps', { a1: mapTree('a1') }), () => {});
    expect([...maps.keys()]).toEqual(['a1']);
  });

  it('finds nothing in another folder', async () => {
    const { maps } = await readClientFolder(folder('music', { 'a.mp3': null }), () => {});
    expect(maps.size).toBe(0);
  });
});
