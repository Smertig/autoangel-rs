import type { Edge } from '../index/types';

/** Models (`.ecm`) that use a file, itself or through other files such as its skeleton actions. */
export function modelsUsing(
  path: string,
  getIncoming: (path: string) => readonly Pick<Edge, 'fromPath'>[],
): string[] {
  const seen = new Set([path]);
  const models: string[] = [];
  for (const file of seen) {
    for (const { fromPath } of getIncoming(file)) {
      if (seen.has(fromPath)) continue;
      // Models that hold this model as a child are not listed: they only use the model.
      if (fromPath.endsWith('.ecm')) {
        if (!models.includes(fromPath)) models.push(fromPath);
      } else {
        seen.add(fromPath);
      }
    }
  }
  return models;
}
