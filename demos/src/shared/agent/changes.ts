import type { History, Step } from '../edits/history';
import type { AgentTool } from './connect';

/** A call ends after a minute, so nothing may be changed later than that. */
export const CHANGE_TIMEOUT_MS = 50_000;

export function checkAllowed(allowed: boolean): void {
  if (allowed) return;
  throw new Error('The user has not allowed changes. Ask them to click Agent on the page and tick '
    + '"Let agents change files".');
}

/** Titles are shown, and written into patches, one on a line. */
export function toStepTitle(title: string): string {
  return title.replace(/\s+/g, ' ').trim();
}

export function describeLastStep({ steps, position }: History<Step>) {
  const last = steps[position - 1];
  return last ? { title: last.title, byAgent: last.byAgent ?? false } : null;
}

/** Undoes only what agents have done. */
export function createUndoTool<S extends Step>(
  isAllowed: () => boolean,
  change: (make: (history: History<S>) => Promise<History<S>>) => Promise<void>,
): AgentTool {
  return {
    name: 'undo_change',
    description: 'Undo the last step of the edit history if an agent made it. Steps of the user cannot be undone.',
    annotations: { untrustedContentHint: true },
    async execute() {
      const signal = AbortSignal.timeout(CHANGE_TIMEOUT_MS);
      let undone = '';
      await change(async ({ steps, position }) => {
        checkAllowed(isAllowed());
        signal.throwIfAborted();
        const last = steps[position - 1];
        if (!last) throw new Error('There is nothing to undo.');
        if (!last.byAgent) throw new Error(`The last step is made by the user: ${last.title}`);
        undone = last.title;
        return { steps, position: position - 1 };
      });
      return { undone };
    },
  };
}
