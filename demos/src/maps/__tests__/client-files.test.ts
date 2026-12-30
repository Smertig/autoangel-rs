import { describe, expect, it } from 'vitest';
import { findClientFiles } from '../client-files';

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

  it('skips folders without a complete map', () => {
    expect(findClientFiles([file('element/maps/x/x.trn2')]).maps.size).toBe(0);
  });

  it('takes only the archives maps need, with their parts', () => {
    const { packages } = findClientFiles(
      ['litmodels.pck', 'litmodels.pkx', 'Building.pck', 'models.pck', 'gfx.pck'].map((name) =>
        file(`element/${name}`),
      ),
    );
    expect(packages.map((p) => [p.stem, p.pkxFiles.length])).toEqual([
      ['building', 0],
      ['litmodels', 1],
    ]);
  });
});
