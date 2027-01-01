/**
 * Visit everything reachable from `seeds` once, breadth first. `expand` gets
 * each level as a whole, so it decides how much of it to load at a time, and
 * returns what the level refers to.
 */
export async function walkGraph(
  seeds: Iterable<string>,
  expand: (level: string[]) => Promise<Iterable<string>>,
): Promise<void> {
  const seen = new Set(seeds);
  let level = [...seen];
  while (level.length > 0) {
    const found = new Set(await expand(level));
    level = [...found].filter((node) => !seen.has(node));
    for (const node of level) seen.add(node);
  }
}
