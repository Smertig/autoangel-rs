import { useMemo, useRef, type RefObject } from 'react';
import type { AgentTool } from '@shared/agent/connect';
import type { PackageView } from '@shared/package';
import { copyModel } from '@shared/util/copied-model';
import type { AutoangelModule } from '../types/autoangel';
import { createPckAgentTools, type PckAgentEdits, type PckAgentPage } from './agent-tools';
import type { PackageSlot } from './usePackageSlots';
import type { PckDebugHandle } from './usePckDebugHandle';

interface PckAgentToolsOptions {
  handle: PckDebugHandle;
  slots: PackageSlot[];
  openFile: ReturnType<PckAgentPage['getOpenFile']>;
  onOpenFile: PckAgentPage['openFile'];
  viewFrom: (pkgId: number) => PackageView;
  getReadIdleTime: PckAgentPage['getReadIdleTime'];
  wasmRef: RefObject<AutoangelModule | null>;
  previewRef: RefObject<HTMLElement | null>;
  /** Without it, the packages are read-only. */
  edits?: PckAgentEdits;
}

/** Tools that always act on the page's current state, so they are registered once. */
export function usePckAgentTools(options: PckAgentToolsOptions): AgentTool[] {
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const canEdit = options.edits !== undefined;
  return useMemo(() => {
    const getWasm = () => {
      const wasm = optionsRef.current.wasmRef.current;
      if (!wasm) throw new Error('The page is still loading.');
      return wasm;
    };
    const toContext = ({ pkgId, path }: { pkgId: number; path: string }) =>
      ({ path, pkg: optionsRef.current.viewFrom(pkgId), wasm: getWasm() });
    return createPckAgentTools({
      handle: options.handle,
      getSlots: () => optionsRef.current.slots,
      getOpenFile: () => optionsRef.current.openFile,
      openFile: (file) => optionsRef.current.onOpenFile(file),
      async downloadWithDependencies(file) {
        const context = toContext(file);
        const { downloadModel, packZip } = await import('@shared/util/download-model');
        return downloadModel(context, '.zip', packZip);
      },
      copyModel: async (file) => copyModel(toContext(file)),
      getWasm,
      getReadIdleTime: options.getReadIdleTime,
      getPreview: () => optionsRef.current.previewRef.current,
      getEdits: canEdit ? () => optionsRef.current.edits! : undefined,
    });
  }, [options.handle, options.getReadIdleTime, canEdit]);
}
