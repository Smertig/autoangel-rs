import { addStep } from '@shared/edits/history';
import type { AgentTool } from '@shared/agent/connect';
import { captureWhenLoaded } from '@shared/agent/screenshot';
import type { downloadModel } from '@shared/util/download-model';
import { basename } from '@shared/util/path';
import { describeChange, planChanges, readContents, type AgentChange, type Originals } from './edits/agentChanges';
import { countChanges, currentChanges, type StepFile } from './edits/types';
import type { EditsApi } from './edits/useEdits';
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
  /** Absent where the packages are read-only. */
  getEdits?: () => PckAgentEdits;
}

export interface PckAgentEdits {
  api: Pick<EditsApi, 'editing' | 'history' | 'change'>;
  /** Whether the user lets agents change files. */
  allowed: boolean;
  originals: Originals;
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
/** A call ends after a minute, so nothing may be changed later than that. */
const CHANGE_TIMEOUT_MS = 50_000;

/** What an agent can do with the PCK viewer. */
export function createPckAgentTools(page: PckAgentPage): AgentTool[] {
  return [...createReadTools(page), ...(page.getEdits ? createEditTools(page.getEdits) : [])];
}

function createReadTools(page: PckAgentPage): AgentTool[] {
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

function createEditTools(getEdits: () => PckAgentEdits): AgentTool[] {
  const checkAllowed = () => {
    if (getEdits().allowed) return;
    throw new Error('The user has not allowed changes. Ask them to click Agent on the page and tick '
      + '"Let agents change files".');
  };

  return [
    {
      name: 'list_changes',
      description: 'List the files that differ from the original archives, changed by the user or by agents. '
        + 'While editing is false, the page and the other tools show the original files; change_files switches to editing by itself.',
      inputSchema: {
        type: 'object',
        properties: {
          offset: { type: 'integer', minimum: 0, description: 'Number of files to skip, to read on when hasMore is true' },
          limit: { type: 'integer', minimum: 1, description: `Maximum number of files, ${DEFAULT_LIMIT} by default` },
        },
      },
      annotations: { readOnlyHint: true, untrustedContentHint: true },
      execute(input) {
        const { offset = 0, limit = DEFAULT_LIMIT } = input as { offset?: number; limit?: number };
        const { api: { editing, history }, allowed, originals } = getEdits();
        const changes = currentChanges(history);
        const files = originals.slots.flatMap(({ pkgId, fileId }) =>
          [...changes.get(fileId) ?? []].map(([path, change]) => describeChange(pkgId, path, change)));
        const last = history.steps[history.position - 1];
        return {
          editing,
          changesAllowed: allowed,
          counts: countChanges(changes),
          lastStep: last ? { title: last.title, byAgent: last.byAgent ?? false } : null,
          files: files.slice(offset, offset + limit),
          hasMore: files.length > offset + limit,
        };
      },
    },
    {
      name: 'change_files',
      description: 'Write, delete or rename files of the open archives, all as one step of the edit history, '
        + 'or none of them if any change is not possible. The archives on the disk stay as they are until the '
        + 'user saves them. Undone steps, which the user could redo, are dropped.',
      inputSchema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'What is done, for the history, e.g. "Made the lion red"' },
          changes: {
            type: 'array',
            minItems: 1,
            items: {
              type: 'object',
              properties: {
                pkgId: FILE_INPUT.properties.pkgId,
                path: { type: 'string', description: 'File path. "write" adds the file if there is none.' },
                action: { type: 'string', enum: ['write', 'delete', 'rename'] },
                text: {
                  type: 'string',
                  description: 'For "write": the new contents, written as UTF-8 without a BOM. The game reads most of '
                    + 'its texts as GBK or UTF-16: encode those yourself and pass them by url.',
                },
                url: {
                  type: 'string',
                  description: 'For "write": where the page fetches the new contents, e.g. '
                    + '"http://127.0.0.1:8123/lion.ski". The server must send "Access-Control-Allow-Origin: *".',
                },
                newPath: { type: 'string', description: 'For "rename": the new path in the same package' },
              },
              required: ['pkgId', 'path', 'action'],
            },
          },
        },
        required: ['title', 'changes'],
      },
      annotations: { untrustedContentHint: true },
      async execute(input) {
        const { title, changes } = input as unknown as { title: string; changes: AgentChange[] };
        checkAllowed();
        const signal = AbortSignal.timeout(CHANGE_TIMEOUT_MS);
        const contents = await readContents(changes, signal);
        let planned: Array<StepFile & { pkgId: number }> = [];
        await getEdits().api.change(async (history, fileIds) => {
          const { slots, getFile } = getEdits().originals;
          planned = await planChanges(changes, contents, currentChanges(history), {
            slots: slots.filter((slot) => fileIds.includes(slot.fileId)), getFile,
          });
          // All of this took time, in which the user may have taken the permission back.
          checkAllowed();
          signal.throwIfAborted();
          return addStep(history, {
            at: Date.now(),
            // A patch lists the titles, one on a line.
            title: title.replace(/\s+/g, ' ').trim(),
            files: planned.map(({ fileId, path, change }) => ({ fileId, path, change })),
            byAgent: true,
          });
        });
        return { files: planned.map(({ pkgId, path, change }) => describeChange(pkgId, path, change)) };
      },
    },
    {
      name: 'undo_change',
      description: 'Undo the last step of the edit history if an agent made it. Steps of the user cannot be undone.',
      annotations: { untrustedContentHint: true },
      async execute() {
        const signal = AbortSignal.timeout(CHANGE_TIMEOUT_MS);
        let undone = '';
        await getEdits().api.change(async ({ steps, position }) => {
          checkAllowed();
          signal.throwIfAborted();
          const last = steps[position - 1];
          if (!last) throw new Error('There is nothing to undo.');
          if (!last.byAgent) throw new Error(`The last step is made by the user: ${last.title}`);
          undone = last.title;
          return { steps, position: position - 1 };
        });
        return { undone };
      },
    },
  ];
}
