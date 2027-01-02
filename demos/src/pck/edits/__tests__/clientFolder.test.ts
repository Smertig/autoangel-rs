import { beforeAll, describe, expect, it } from 'vitest';
import * as autoangel from 'autoangel';
import wasmData from 'autoangel/autoangel_bg.wasm?url&inline';
import type { AutoangelModule } from '../../../types/autoangel';
import { ClientFolder, groupChanges, isClientFolder, replaceInClient, type ClientChange } from '../clientFolder';
import { JOURNAL, isInterrupted, renameJournal, restoreInterrupted } from '../renameJournal';
import { replaceFiles } from '../replace';
import { directory, makePackage, type Folder } from './folder';

const wasm = autoangel as unknown as AutoangelModule;

beforeAll(async () => {
  autoangel.initSync({ module: await (await fetch(wasmData)).arrayBuffer() });
});

const file = (name: string, text: string) => new File([text], name, { lastModified: 1000 });

/** A game with a package `a`, which also has a folder, and a map. */
function setUp(): Folder {
  return new Map<string, Folder | File>([
    ['A.pck', makePackage('A.pck').pckFile],
    ['a', new Map([['Loose.txt', file('Loose.txt', 'loose')]])],
    ['Maps', new Map([['a33', new Map([['A33.ecwld', file('A33.ecwld', 'world')]])]])],
  ]);
}

/** All files by path; those of packages as `package:path`. */
async function contents(folder: Folder, path = ''): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const [name, entry] of folder) {
    if (entry instanceof Map) {
      Object.assign(out, { [`${path}${name}/`]: '' }, await contents(entry, `${path}${name}/`));
    } else if (name.endsWith('.pck')) {
      using pkg = await autoangel.PckPackage.openFile(entry);
      for (const p of pkg.fileList()) out[`${name}:${p}`] = new TextDecoder().decode(await pkg.getFile(p));
    } else {
      out[path + name] = await entry.text();
    }
  }
  return out;
}

/** Files of a folder without reading packages. */
const textOf = async (folder: Folder) =>
  Object.fromEntries(await Promise.all([...folder].map(async ([name, f]) => [name, await (f as File).text()])));

/** Plan `changes` of path → new text and apply them. */
async function change(
  folder: Folder,
  changes: Record<string, string | null>,
  { keepOld = false, before }: { keepOld?: boolean; before?: Parameters<typeof directory>[1] } = {},
) {
  const client = new ClientFolder(wasm, directory(folder), null);
  const planned: ClientChange[] = [];
  for (const [path, text] of Object.entries(changes)) {
    const { place, content } = await client.find(path);
    planned.push({ path, place, exists: content !== undefined, content: text === null ? null : new Blob([text]) });
  }
  await client.close();
  const { packages, files } = groupChanges(planned, null);
  return replaceInClient(wasm, packages, files, directory(folder, before), keepOld, {
    signal: new AbortController().signal, onProgress: () => {},
  });
}

const CHANGES = { 'a/1.txt': 'new', 'maps/a33/a33.ecwld': 'changed', 'maps/b/new.txt': 'added' };

describe('ClientFolder', () => {
  it('finds files like the game does', async () => {
    const client = new ClientFolder(wasm, directory(setUp()), null);
    const find = async (path: string) => {
      const { place, content } = await client.find(path);
      return [place.kind, content && new TextDecoder().decode(content)];
    };
    expect(await find('a/1.txt')).toEqual(['package', 'text 1']);
    expect(await find('a/loose.txt')).toEqual(['disk', 'loose']);
    expect(await find('a/new.txt')).toEqual(['package', undefined]);
    expect(await find('maps/a33/a33.ecwld')).toEqual(['disk', 'world']);
    expect(await find('maps/b/new.txt')).toEqual(['disk', undefined]);
    expect(await find('new.txt')).toEqual(['disk', undefined]);
    await client.close();
  });

  it('does not touch files with the names that replacing needs', async () => {
    const client = new ClientFolder(wasm, directory(setUp()), null);
    for (const path of [JOURNAL, 'maps/x.autoangel-new']) {
      await expect(client.find(path)).rejects.toThrow('needs this name');
    }
    await client.close();
  });

  it('tells which package cannot be opened', async () => {
    const client = new ClientFolder(wasm, directory(new Map([['b.pck', file('b.pck', 'x')]])), null);
    await expect(client.find('b/1.txt')).rejects.toThrow(/^Cannot open b\.pck: /);
    await client.close();
  });
});

describe('replaceInClient', () => {
  it('changes packages and other files together', async () => {
    const folder = setUp();
    await change(folder, { ...CHANGES, 'a/loose.txt': null });
    expect(await contents(folder)).toEqual({
      'A.pck:a\\1.txt': 'new',
      'A.pck:a\\2.txt': 'text 2',
      'a/': '',
      'Maps/': '',
      'Maps/a33/': '',
      'Maps/a33/A33.ecwld': 'changed',
      'Maps/b/': '',
      'Maps/b/new.txt': 'added',
    });
  });

  it('changes an unpacked client, which has no packages', async () => {
    const folder: Folder = new Map<string, Folder | File>([
      ['Maps', new Map([['a33', new Map([['A33.ecwld', file('A33.ecwld', 'world')]])]])],
    ]);
    expect(await isClientFolder(directory(folder))).toBe(true);
    expect(await isClientFolder(directory(new Map([['readme.txt', file('readme.txt', '')]])))).toBe(false);
    await change(folder, { 'maps/a33/a33.ecwld': 'new world', 'litmodels/a33/castle.bmd': 'castle' });
    expect(await contents(folder)).toMatchObject({
      'Maps/a33/A33.ecwld': 'new world', 'litmodels/a33/castle.bmd': 'castle',
    });
  });

  it('keeps the old files if asked', async () => {
    const folder = setUp();
    await change(folder, CHANGES, { keepOld: true });
    expect(await contents(folder)).toMatchObject({ 'Maps/a33/A33.ecwld.bak': 'world' });
    expect(folder.has('A.pck.bak')).toBe(true);
  });

  it('refuses a new file with the name of a kept one', async () => {
    const folder = setUp();
    const original = await contents(folder);
    await expect(change(folder, { 'maps/a33/a33.ecwld': 'x', 'maps/a33/a33.ecwld.bak': 'y' }, { keepOld: true }))
      .rejects.toThrow('Two files would be named');
    expect(await contents(folder)).toEqual(original);
  });

  it.each([0, 1, 2, 3, 4])('puts everything back when renaming fails after %i files', async (count) => {
    const folder = setUp();
    const original = await contents(folder);
    let moves = 0;
    await expect(change(folder, CHANGES, {
      before: (operation) => {
        if (operation === 'move' && moves++ === count) throw new Error('The file is used');
      },
    })).rejects.toThrow(/^The file is used$/);
    expect(await contents(folder)).toEqual(original);
  });

  it('puts everything back when the last file cannot be written', async () => {
    const folder = setUp();
    const original = await contents(folder);
    await expect(change(folder, CHANGES, {
      before: (operation, name) => {
        if (operation === 'write' && name.startsWith('new.txt')) throw new Error('The disk is full');
      },
    })).rejects.toThrow('The disk is full');
    expect(await contents(folder)).toEqual(original);
  });

  it('changes nothing if a file was changed after it was compared', async () => {
    const folder = setUp();
    const maps = (folder.get('Maps') as Folder).get('a33') as Folder;
    await expect(change(folder, CHANGES, {
      before: (operation, name) => {
        if (operation === 'write' && name.startsWith('A.pck')) maps.set('A33.ecwld', file('A33.ecwld', 'of the game'));
      },
    })).rejects.toThrow('is not the one that was read');
    expect(await contents(folder)).toMatchObject({ 'A.pck:a\\1.txt': 'text 1', 'Maps/a33/A33.ecwld': 'of the game' });
  });
});

describe('restoreInterrupted', () => {
  // The page is closed: nothing works after that, including putting the files back.
  it.each([0, 1, 2, 3, 4, 5])('puts the old files back when the page was closed after %i renames', async (count) => {
    for (const keepOld of [false, true]) {
      const folder = setUp();
      const original = await contents(folder);
      let moves = 0;
      let isClosed = false;
      await expect(change(folder, CHANGES, {
        keepOld,
        before: (operation, name) => {
          isClosed ||= (operation === 'move' && moves++ === count) || (operation === 'remove' && name === JOURNAL);
          if (isClosed) throw new Error('Closed');
        },
      })).rejects.toThrow('Closed');
      expect(await isInterrupted(directory(folder))).toBe(true);

      // Putting back is interrupted as well, each time one operation later, and then repeated.
      for (let allowed = 0; await isInterrupted(directory(folder)); allowed++) {
        let done = 0;
        await restoreInterrupted(directory(folder, () => {
          if (done++ >= allowed) throw new Error('Closed');
        })).catch(() => {});
      }

      expect(await isInterrupted(directory(folder))).toBe(false);
      const { 'Maps/b/': _, ...restoredFiles } = await contents(folder);
      expect(restoredFiles).toEqual(original);
    }
  });

  it('changes nothing if the files are already put back', async () => {
    const folder = setUp();
    const original = await contents(folder);
    let moves = 0;
    await expect(change(folder, CHANGES, {
      before: (operation, name) => {
        if (operation === 'move' && moves++ === 4) throw new Error('The file is used');
        if (operation === 'remove' && name === JOURNAL) throw new Error('The file is used');
      },
    })).rejects.toThrow('The file is used');
    expect(await isInterrupted(directory(folder))).toBe(true);
    await restoreInterrupted(directory(folder));
    expect(await contents(folder)).toEqual(original);
  });

  // The library names the parts itself, so their case may become another one.
  it.each([false, true])('does not take an old file for a new one in another case (names ignore it: %s)', async (ignoreCase) => {
    const names = ['a.pck', 'a.PKX'];
    let closedAny = false;
    for (let closedAfter = 0; closedAfter < 12; closedAfter++) {
      const folder: Folder = new Map(names.map((name) => [name, file(name, `old ${name}`)]));
      const original = await textOf(folder);
      const open = (before?: Parameters<typeof directory>[1]) => directory(folder, before, ignoreCase);
      let done = 0;
      const root = open((operation) => {
        if (operation !== 'write' && done++ >= closedAfter) throw new Error('Closed');
      });
      await replaceFiles([{
        folder: root,
        path: '',
        old: names.map((name) => folder.get(name) as File),
        write: async (suffix, created) => {
          for (const name of ['a.pck', 'a.pkx']) {
            folder.set(name + suffix, file(name, `new ${name}`));
            created.push(name + suffix);
          }
          return ['a.pck', 'a.pkx'];
        },
      }], false, { signal: new AbortController().signal, onProgress: () => {} }, renameJournal(root)).catch(() => {});
      if (!await isInterrupted(open())) continue;

      for (let allowed = 0; await isInterrupted(open()); allowed++) {
        let restored = 0;
        await restoreInterrupted(open(() => {
          if (restored++ >= allowed) throw new Error('Closed');
        })).catch(() => {});
      }
      expect(await textOf(folder)).toEqual(original);
      closedAny = true;
    }
    expect(closedAny).toBe(true);
  });
});
