import { describe, expect, it, vi } from 'vitest';
import { buildTree } from '@shared/components/FileTree';
import { createPckAgentTools, type PckAgentPage } from '../agent-tools';
import type { PackageSlot } from '../usePackageSlots';
import { createPckDebugHandle } from '../usePckDebugHandle';

const files = ['models/lion/a.ecm', 'models/lion/b.ski', 'models/lion/c.dds'];
const slot: PackageSlot = {
  pkgId: 7,
  stem: 'models',
  colorIndex: 0,
  color: '#4dabf7',
  fileList: files,
  tree: buildTree(files),
  version: 0x20002,
  fileCount: files.length,
  pckName: 'models.pck',
  pckSize: 1024,
  fileId: 'models.pck|1024|0',
};

function setup() {
  const openFile = vi.fn();
  const downloadWithDependencies = vi.fn<PckAgentPage['downloadWithDependencies']>(async () => ({
    fileName: 'a.zip',
    fileCount: 3,
    missing: [{ candidates: ['sound/roar.wav', 'sfx/roar.wav'], referencedBy: [files[0]] }],
    unparsed: [],
  }));
  const copyModel = vi.fn<PckAgentPage['copyModel']>(async () => ({ fileCount: 2, missing: [], unparsed: [] }));
  const getSlots = () => [slot];
  const tools = createPckAgentTools({
    handle: createPckDebugHandle('local', getSlots, async () => new Uint8Array()),
    getSlots,
    getOpenFile: () => null,
    openFile,
    downloadWithDependencies,
    copyModel,
    getWasm: () => { throw new Error('The page is still loading.'); },
    getReadIdleTime: () => 0,
    getPreview: () => null,
  });
  const call = async (name: string, input: Record<string, unknown>) =>
    tools.find((tool) => tool.name === name)!.execute(input, { signal: new AbortController().signal });
  return { call, openFile, downloadWithDependencies, copyModel };
}

describe('createPckAgentTools', () => {
  it('reads search results page by page', async () => {
    const { call } = setup();
    const page = async (offset: number) => {
      const { files: found, hasMore } = await call('find_files', { query: 'LION', offset, limit: 2 }) as {
        files: Array<{ path: string }>; hasMore: boolean;
      };
      return [found.map((f) => f.path), hasMore];
    };
    expect(await page(0)).toEqual([files.slice(0, 2), true]);
    expect(await page(1)).toEqual([files.slice(1), false]);
    expect(await page(3)).toEqual([[], false]);
  });

  it('opens only files that exist, by any spelling of the path', async () => {
    const { call, openFile } = setup();
    await call('open_file', { pkgId: 7, path: 'Models\\Lion\\A.ecm' });
    expect(openFile).toHaveBeenCalledWith({ pkgId: 7, path: files[0] });
    await expect(call('open_file', { pkgId: 7, path: 'missing.ecm' })).rejects.toThrow(/File not found/);
    expect(openFile).toHaveBeenCalledTimes(1);
  });

  it('downloads a model with its dependencies and tells what is missing', async () => {
    const { call, downloadWithDependencies } = setup();
    expect(await call('download_file', { pkgId: 7, path: 'Models\\Lion\\A.ecm', withDependencies: true }))
      .toEqual({ fileName: 'a.zip', fileCount: 3, missing: ['sound/roar.wav'], unparsed: [] });
    expect(downloadWithDependencies).toHaveBeenCalledWith({ pkgId: 7, path: files[0] });
  });

  it('copies models, but not their parts', async () => {
    const { call, copyModel } = setup();
    expect(await call('copy_model', { pkgId: 7, path: 'Models\\Lion\\A.ecm' }))
      .toEqual({ copied: files[0], fileCount: 2, missing: [], unparsed: [] });
    expect(copyModel).toHaveBeenCalledWith({ pkgId: 7, path: files[0] });
    await expect(call('copy_model', { pkgId: 7, path: files[1] })).rejects.toThrow(/Not an .ecm file/);
  });
});
