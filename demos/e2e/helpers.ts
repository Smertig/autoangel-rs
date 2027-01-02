import { readFileSync } from 'fs';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);

// Mode-aware URL helper for E2E specs.
//
// Default ("pinned" mode, E2E_MODE unset): tests hit pages without
// the `?local` query param, so the demo's `resolveCDN()` picks the
// CDN URL for the autoangel version pinned in `demos/package.json`.
// The pinned mode is what CI runs — `tsconfig.published.json` resolves
// `'autoangel'` types via `node_modules`, and playwright navigates to
// the CDN-served wasm.
//
// `E2E_MODE=local` ("local" mode): appends `?local` so `resolveCDN()`
// picks the locally-built `autoangel-wasm/pkg` served by Vite. Used
// via `npm run test:e2e:local`, which first asserts the demos pin
// matches the workspace version.
export function gotoPath(path: string): string {
  if (process.env.E2E_MODE !== 'local') return path;
  const sep = path.includes('?') ? '&' : '?';
  return `${path}${sep}local`;
}

// Screenshots use one bundled font everywhere so they match across machines.
export const FONT_CSS = [400, 700]
  .map((weight) => {
    const file = require.resolve(
      `@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${weight}-normal.woff2`,
    );
    const data = readFileSync(file).toString('base64');
    return `@font-face { font-family: 'E2E Mono'; font-weight: ${weight};
      src: url(data:font/woff2;base64,${data}) format('woff2'); }`;
  })
  .join('\n')
  + "\n* { font-family: 'E2E Mono' !important; }";

// A few pixels of slack: ✓ and ✕ are not in the bundled font's latin subset and
// fall back to a system font, whose antialiasing differs slightly between machines.
export const SHOT = { maxDiffPixels: 30 };

/** Calls a tool the way the relay does. */
export async function callTool(page: Page, name: string, input: object = {}) {
  // The page registers its tools some time after the user has allowed access.
  await page.waitForFunction(
    async (name) => (await document.modelContext?.getTools())?.some((tool) => tool.name === name), name,
  );
  return page.evaluate(async ([name, input]) => {
    const context = document.modelContext!;
    const tool = (await context.getTools()).find((t) => t.name === name)!;
    return JSON.parse(await context.executeTool(tool, input));
  }, [name, input] as const);
}
