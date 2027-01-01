import type { AgentTool } from '@shared/agent/connect';
import { captureCanvas } from '@shared/agent/screenshot';
import { basename } from '@shared/util/path';
import type { PackageSlot } from './usePackageSlots';
import { resolveFile, type PckDebugHandle } from './usePckDebugHandle';

export interface PckAgentPage {
  handle: PckDebugHandle;
  getSlots(): PackageSlot[];
  getOpenFile(): { pkgId: number; path: string } | null;
  openFile(file: { pkgId: number; path: string }): void;
  /** Where the open file is shown. */
  getPreview(): HTMLElement | null;
}

const FILE_INPUT = {
  type: 'object',
  properties: {
    pkgId: { type: 'integer', description: 'Package ID from list_packages' },
    path: { type: 'string', description: 'File path from find_files' },
  },
  required: ['pkgId', 'path'],
};

interface FileInput {
  pkgId: number;
  path: string;
}

const DEFAULT_LIMIT = 50;

/** What an agent can do with the PCK viewer. */
export function createPckAgentTools(page: PckAgentPage): AgentTool[] {
  return [
    {
      name: 'list_packages',
      description: 'List the Perfect World .pck archives open in this tab, and the file shown in it now.',
      annotations: { readOnlyHint: true, untrustedContentHint: true },
      execute: () => ({
        packages: page.getSlots().map(({ pkgId, pckName, pckSize, fileCount }) =>
          ({ pkgId, pckName, pckSize, fileCount })),
        openFile: page.getOpenFile(),
      }),
    },
    {
      name: 'find_files',
      description: 'Find files in the open archives by case-insensitive parts of the path. '
        + 'Paths use forward slashes and are often in Chinese.',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Parts of the path in any order, separated by spaces, e.g. "狮子 .ecm"' },
          pkgId: { type: 'integer', description: 'Search only this package' },
          offset: { type: 'integer', minimum: 0, description: 'Number of files to skip, to read on when hasMore is true' },
          limit: { type: 'integer', minimum: 1, description: `Maximum number of files, ${DEFAULT_LIMIT} by default` },
        },
        required: ['query'],
      },
      annotations: { readOnlyHint: true, untrustedContentHint: true },
      execute(input) {
        const { query, pkgId, offset = 0, limit = DEFAULT_LIMIT } = input as {
          query: string; pkgId?: number; offset?: number; limit?: number;
        };
        const end = offset + limit;
        const found = page.handle.findFiles(query, { pkgId, limit: end + 1 });
        return { files: found.slice(offset, end), hasMore: found.length > end };
      },
    },
    {
      name: 'open_file',
      description: 'Show a file in the tab, as a click on it in the file tree does. Models and effects take '
        + 'a moment to load.',
      inputSchema: FILE_INPUT,
      annotations: { untrustedContentHint: true },
      execute(input) {
        const { pkgId, path } = input as unknown as FileInput;
        const file = { pkgId, path: resolveFile(page.getSlots(), pkgId, path) };
        page.openFile(file);
        return { opened: file };
      },
    },
    {
      name: 'download_file',
      description: 'Save an unpacked file to the download folder of the user\'s browser. The browser may ask '
        + 'the user first, and adds a number to the name if it is taken.',
      inputSchema: FILE_INPUT,
      annotations: { untrustedContentHint: true },
      async execute(input) {
        const { pkgId, path } = input as unknown as FileInput;
        await page.handle.downloadFile(pkgId, path);
        return { fileName: basename(resolveFile(page.getSlots(), pkgId, path)) };
      },
    },
    {
      name: 'screenshot',
      description: 'Take a picture of the model, effect or image shown in the tab, from the current camera.',
      annotations: { readOnlyHint: true, untrustedContentHint: true },
      execute: () => captureCanvas(page.getPreview()),
    },
  ];
}
