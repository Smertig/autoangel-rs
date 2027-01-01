import { useMemo, useRef, type RefObject } from 'react';
import type { AgentTool } from '@shared/agent/connect';
import { createPckAgentTools, type PckAgentPage } from './agent-tools';
import type { PackageSlot } from './usePackageSlots';
import type { PckDebugHandle } from './usePckDebugHandle';

/** Tools that always act on the page's current state, so they are registered once. */
export function usePckAgentTools(
  handle: PckDebugHandle,
  slots: PackageSlot[],
  openFile: ReturnType<PckAgentPage['getOpenFile']>,
  onOpenFile: PckAgentPage['openFile'],
  previewRef: RefObject<HTMLElement | null>,
): AgentTool[] {
  const stateRef = useRef({ slots, openFile, onOpenFile });
  stateRef.current = { slots, openFile, onOpenFile };
  return useMemo(
    () => createPckAgentTools({
      handle,
      getSlots: () => stateRef.current.slots,
      getOpenFile: () => stateRef.current.openFile,
      openFile: (file) => stateRef.current.onOpenFile(file),
      getPreview: () => previewRef.current,
    }),
    [handle, previewRef],
  );
}
