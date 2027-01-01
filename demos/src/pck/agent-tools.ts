import type { AgentTool } from '@shared/agent/connect';
import { captureWhenLoaded } from '@shared/agent/screenshot';
import type { downloadModel } from '@shared/util/download-model';
import { basename } from '@shared/util/path';
import type { PackageSlot } from './usePackageSlots';
import { resolveFile, type PckDebugHandle } from './usePckDebugHandle';

export interface PckAgentPage {
  handle: PckDebugHandle;
  getSlots(): PackageSlot[];
  getOpenFile(): { pkgId: number; path: string } | null;
  openFile(file: { pkgId: number; path: string }): void;
  /** Downloads a file and everything it refers to as one ZIP archive. */
  downloadWithDependencies(file: { pkgId: number; path: string }): ReturnType<typeof downloadModel>;
  /** For how long, in ms, the page has not read any file from the archives. */
  getReadIdleTime(): number;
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
const DEFAULT_SETTLE_MS = 300;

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
      description: 'Show a file in the tab, as a click on it in the file tree does. It may still be '
        + 'loading afterwards; screenshot waits for it.',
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
      inputSchema: {
        ...FILE_INPUT,
        properties: {
          ...FILE_INPUT.properties,
          withDependencies: {
            type: 'boolean',
            description: 'For .ecm, .smd, .ski and .gfx: save a ZIP archive with the file and everything it refers '
              + 'to (skeletons, skins, animations, textures, effects, sounds). If this takes over a minute, the call times out, but the archive '
              + 'is still saved when it is ready.',
          },
        },
      },
      annotations: { untrustedContentHint: true },
      async execute(input) {
        const { pkgId, path: rawPath, withDependencies } = input as unknown as FileInput & { withDependencies?: boolean };
        const path = resolveFile(page.getSlots(), pkgId, rawPath);
        if (withDependencies) {
          const { fileName, fileCount, missing, unparsed } = await page.downloadWithDependencies({ pkgId, path });
          return { fileName, fileCount, missing: missing.map(({ candidates }) => candidates[0]), unparsed };
        }
        await page.handle.downloadFile(pkgId, path);
        return { fileName: basename(path) };
      },
    },
    {
      name: 'screenshot',
      description: 'Take a picture of the model, effect or image shown in the tab, from the current camera. '
        + 'Waits until it has loaded, for up to 30 seconds.',
      inputSchema: {
        type: 'object',
        properties: {
          settleMs: {
            type: 'integer',
            minimum: 0,
            description: 'The file counts as loaded when nothing has been read from the archives for this many '
              + `milliseconds, ${DEFAULT_SETTLE_MS} by default. Raise it if the picture is incomplete.`,
          },
        },
      },
      annotations: { readOnlyHint: true, untrustedContentHint: true },
      async execute(input) {
        if (!page.getOpenFile()) throw new Error('No file is open.');
        const { settleMs = DEFAULT_SETTLE_MS } = input as { settleMs?: number };
        return captureWhenLoaded(page.getPreview, page.getReadIdleTime, settleMs);
      },
    },
  ];
}
