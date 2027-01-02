import { addStep } from '@shared/edits/history';
import { CHANGE_TIMEOUT_MS, checkAllowed, createUndoTool, describeLastStep, toStepTitle } from '@shared/agent/changes';
import type { AgentTool } from '@shared/agent/connect';
import { captureWhenLoaded } from '@shared/agent/screenshot';
import { getCopiedModel, keepCopiedModel, type copyModel } from '@shared/util/copied-model';
import type { downloadModel } from '@shared/util/download-model';
import { basename } from '@shared/util/path';
import { describeChange, planChanges, readContents, type AgentChange } from './edits/agentChanges';
import { editPackages, type EditedPackages, type Originals } from './edits/editedPackages';
import { countChanges, currentChanges, type Changes, type EditStep, type StepFile } from './edits/types';
import type { EditsApi } from './edits/useEdits';
import type { AutoangelModule } from '../types/autoangel';
import { planConversion, planPaste, preparePaste, VERSIONS_INPUT, type AgentVersions, type ModelPlan } from './versions/agentModels';
import type { PackageSlot } from './usePackageSlots';
import { resolveFile, type PckDebugHandle } from './usePckDebugHandle';

export interface PckAgentPage {
  handle: PckDebugHandle;
  getSlots(): PackageSlot[];
  getOpenFile(): { pkgId: number; path: string } | null;
  openFile(file: { pkgId: number; path: string }): void;
  /** Downloads a file and everything it refers to as one ZIP archive. */
  downloadWithDependencies(file: { pkgId: number; path: string }): ReturnType<typeof downloadModel>;
  /** Copies a model with everything it refers to, for `paste_model` in any tab. */
  copyModel(file: { pkgId: number; path: string }): ReturnType<typeof copyModel>;
  /** Fails while the page is loading. */
  getWasm(): AutoangelModule;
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

const MODEL_INPUT = {
  ...FILE_INPUT.properties,
  path: { type: 'string', description: 'Path of the .ecm file' },
};

const PREVIEW_INPUT = {
  type: 'boolean',
  description: 'Only tell what would be done, and change nothing. Works also if the user has not allowed changes.',
};

function resolveModel(slots: PackageSlot[], pkgId: number, path: string): string {
  const resolved = resolveFile(slots, pkgId, path);
  if (!resolved.endsWith('.ecm')) throw new Error(`Not an .ecm file: ${path}`);
  return resolved;
}

const DEFAULT_LIMIT = 50;
const DEFAULT_SETTLE_MS = 300;

/** What an agent can do with the PCK viewer. */
export function createPckAgentTools(page: PckAgentPage): AgentTool[] {
  return [...createReadTools(page), ...(page.getEdits ? createEditTools(page.getEdits, page.getWasm) : [])];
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
      name: 'copy_model',
      description: 'Copy a model (.ecm) with everything it refers to, as the Copy model button does, to put it into '
        + 'other packages with paste_model, also in another tab. It replaces the model copied before.',
      inputSchema: { type: 'object', properties: MODEL_INPUT, required: ['pkgId', 'path'] },
      annotations: { untrustedContentHint: true },
      async execute(input) {
        const { pkgId, path: rawPath } = input as unknown as FileInput;
        const path = resolveModel(page.getSlots(), pkgId, rawPath);
        const { fileCount, missing, unparsed } = await page.copyModel({ pkgId, path });
        return { copied: path, fileCount, missing: missing.map(({ candidates }) => candidates[0]), unparsed };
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

function createEditTools(getEdits: () => PckAgentEdits, getWasm: PckAgentPage['getWasm']): AgentTool[] {
  /** Adds what `plan` returns for the files with all changes in effect, also those not shown now, as a step. */
  async function change<P extends { title: string; files: StepFile[] }>(
    plan: (originals: Originals, current: Changes) => Promise<P>,
    signal: AbortSignal,
  ): Promise<P> {
    let planned: P | undefined;
    await getEdits().api.change(async (history, fileIds) => {
      const { slots, getFile } = getEdits().originals;
      planned = await plan(
        { slots: slots.filter((slot) => fileIds.includes(slot.fileId)), getFile }, currentChanges(history),
      );
      // All of this took time, in which the user may have taken the permission back.
      checkAllowed(getEdits().allowed);
      signal.throwIfAborted();
      const { title, files } = planned;
      return addStep(history, { at: Date.now(), title: toStepTitle(title), files, byAgent: true });
    });
    return planned!;
  }

  /** Makes the changes of `plan`, or only tells about them. */
  async function changeModel(
    plan: (packages: EditedPackages) => Promise<ModelPlan>,
    preview: boolean,
    signal: AbortSignal,
  ): Promise<object> {
    if (preview) {
      const { api: { history }, originals } = getEdits();
      const { title, report } = await plan(editPackages(originals, currentChanges(history)));
      signal.throwIfAborted();
      return { preview: title, ...report };
    }
    const { title, report } = await change(async (originals, current) => {
      const planned = await plan(editPackages(originals, current));
      if (planned.files.length === 0) throw new Error(`There is nothing to change: ${JSON.stringify(planned.report)}`);
      return planned;
    }, signal);
    return { done: title, ...report };
  }

  return [
    {
      name: 'list_changes',
      description: 'List the files that differ from the original archives, changed by the user or by agents. '
        + 'While editing is false, the page and the other tools show the original files; any change by an agent switches to editing by itself.',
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
        return {
          editing,
          changesAllowed: allowed,
          counts: countChanges(changes),
          lastStep: describeLastStep(history),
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
        checkAllowed(getEdits().allowed);
        const signal = AbortSignal.timeout(CHANGE_TIMEOUT_MS);
        const contents = await readContents(changes, signal);
        const { planned } = await change(async (originals, current) => {
          const planned = await planChanges(changes, contents, current, originals);
          return { title, files: planned.map(({ fileId, path, change }) => ({ fileId, path, change })), planned };
        }, signal);
        return { files: planned.map(({ pkgId, path, change }) => describeChange(pkgId, path, change)) };
      },
    },
    {
      name: 'paste_model',
      description: 'Put the model copied last, by copy_model or by the user in any tab, into the open archives, as '
        + 'one step of the edit history. Files newer than the versions found in the archives are converted, as the '
        + 'game may not load them. Existing files that differ are left as they are and listed in conflicts.',
      inputSchema: {
        type: 'object',
        properties: {
          versions: {
            ...VERSIONS_INPUT,
            description: 'Newest versions that the client of these archives reads. By default, those that the user '
              + 'has chosen for it, or else the newest ones found in a sample of its files.',
          },
          replace: {
            type: 'array', items: { type: 'string' }, description: 'Paths from conflicts to replace too',
          },
          pkgIds: {
            type: 'array',
            items: { type: 'integer' },
            description: 'Which packages to paste into, if several open ones have the same root folder',
          },
          preview: PREVIEW_INPUT,
        },
      },
      annotations: { untrustedContentHint: true },
      async execute(input) {
        const { versions = {}, replace = [], pkgIds = [], preview = false } = input as {
          versions?: AgentVersions; replace?: string[]; pkgIds?: number[]; preview?: boolean;
        };
        if (!preview) checkAllowed(getEdits().allowed);
        const signal = AbortSignal.timeout(CHANGE_TIMEOUT_MS);
        const wasm = getWasm();
        const copied = await getCopiedModel();
        if (!copied) throw new Error('No model is copied. Call copy_model first.');
        const prepared = await preparePaste(wasm, copied, { versions, pkgIds }, getEdits().originals, signal);
        const result = await changeModel(
          (packages) => planPaste(wasm, prepared, replace, packages, signal), preview, signal,
        );
        // If this fails, it is only forgotten earlier.
        if (!preview) void keepCopiedModel().catch(() => {});
        return result;
      },
    },
    {
      name: 'convert_model',
      description: 'Convert the files of a model (.ecm) to older versions in place, as one step of the edit history. '
        + 'Other models that use the same files get the converted ones too.',
      inputSchema: {
        type: 'object',
        properties: {
          ...MODEL_INPUT,
          versions: {
            ...VERSIONS_INPUT,
            description: 'Versions to convert newer files to. Formats left out stay as they are.',
          },
          preview: PREVIEW_INPUT,
        },
        required: ['pkgId', 'path', 'versions'],
      },
      annotations: { untrustedContentHint: true },
      async execute(input) {
        const { pkgId, path, versions, preview = false } = input as unknown as FileInput & {
          versions: AgentVersions; preview?: boolean;
        };
        if (!preview) checkAllowed(getEdits().allowed);
        const wasm = getWasm();
        const signal = AbortSignal.timeout(CHANGE_TIMEOUT_MS);
        return changeModel(async (packages) => {
          const model = { pkgId, path: resolveModel(packages.slots, pkgId, path) };
          return planConversion(wasm, model, versions, packages, signal);
        }, preview, signal);
      },
    },
    createUndoTool<EditStep>(() => getEdits().allowed, (make) => getEdits().api.change(make)),
  ];
}
