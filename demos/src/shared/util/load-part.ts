/** A file of the site could not be downloaded; the browser repeats the failure until a reload. */
export class PartLoadError extends Error {}

/** Marks a failed `import()`, so that `LazyBoundary` tells it from errors of the loaded code. */
export function loadPart<T>(part: Promise<T>): Promise<T> {
  return part.catch((cause) => {
    throw new PartLoadError('A part of the page could not be loaded.', { cause });
  });
}
