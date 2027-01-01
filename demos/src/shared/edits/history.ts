/** A history of steps that the user can undo and redo. */

export interface Step {
  at: number;
  /** What was done, e.g. `Replaced sword.ecm`. */
  title: string;
  /** Made by an AI agent, which may undo only its own steps. */
  byAgent?: boolean;
}

export interface History<S extends Step> {
  steps: S[];
  /** How many of `steps` are in effect; the ones after them are undone. */
  position: number;
}

/** Add a step after the current one, dropping the undone ones. */
export function addStep<S extends Step>({ steps, position }: History<S>, step: S): History<S> {
  return { steps: [...steps.slice(0, position), step], position: position + 1 };
}
