import { describe, expect, it } from 'vitest';
import { createPackageView } from '@shared/package';
import { groupMissing } from '../missingFiles';

const pkg = (...paths: string[]) => createPackageView({
  getData: async () => new Uint8Array(),
  resolve: () => null,
  list: (prefix) => paths.filter((p) => p.startsWith(prefix)),
});
const missing = (...candidates: string[]) => ({ candidates, referencedBy: ['models/a.ecm'] });

describe('groupMissing', () => {
  it('names the archive to open and puts files of open ones last', () => {
    const skin = missing('models/a.ski');
    const effect = missing('gfx/a.gfx');
    const texture = missing('gfx/textures/a.dds');
    const sound = missing('sfx/a.wav');
    expect(groupMissing([skin, effect, sound, texture], pkg('models/a.ecm', 'gfxother/a'))).toEqual([
      { archive: 'gfx.pck', files: [effect, texture] },
      { archive: 'sfx.pck', files: [sound] },
      { archive: null, files: [skin] },
    ]);
  });

  it('takes the archive from the path completed with its directory', () => {
    const skin = missing('npcs/a.ski', 'models/npcs/a.ski');
    expect(groupMissing([skin], pkg('gfx/a.gfx'))[0].archive).toBe('models.pck');
    expect(groupMissing([skin], pkg('models/a.ecm'))[0].archive).toBeNull();
  });
});
