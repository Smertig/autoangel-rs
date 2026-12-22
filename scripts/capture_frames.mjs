// Helper of before_after_gif.py: saves frames of models opened in one version of demos/.
// Recording runs on a stepped clock, so slow software rendering does not affect
// the timing.
import { mkdirSync, writeFileSync } from 'fs';
import { createRequire } from 'module';
import { join } from 'path';
import { pathToFileURL } from 'url';

const [demos, out, frames, stepMs, waitSec, rotate, browserPath, packages, ...models] = process.argv.slice(2);
const require = createRequire(join(process.cwd(), 'package.json'));
const { chromium } = require('@playwright/test');
const { createServer } = await import(pathToFileURL(join(process.cwd(), 'node_modules/vite/dist/node/index.js')));

function installClock() {
  const realNow = performance.now.bind(performance);
  const realRaf = window.requestAnimationFrame.bind(window);
  const realCancel = window.cancelAnimationFrame.bind(window);
  const queue = new Map();
  const real = new Set();
  let now = null;
  let lastId = 1e9;
  const enqueue = (callback) => (queue.set(++lastId, callback), lastId);
  performance.now = () => now ?? realNow();
  window.requestAnimationFrame = (callback) => {
    if (now !== null) return enqueue(callback);
    const id = realRaf((t) => {
      real.delete(id);
      if (now === null) callback(t);
      else enqueue(callback);
    });
    real.add(id);
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    queue.delete(id);
    real.delete(id);
    realCancel(id);
  };
  window.__freeze = () => {
    now = realNow();
  };
  // True once no callback is left on the browser's own clock.
  window.__frozen = () => now !== null && real.size === 0;
  window.__step = (ms) => {
    now += ms;
    const callbacks = [...queue.values()];
    queue.clear();
    for (const callback of callbacks) callback(now);
  };
}

const proxyUrl = process.env.HTTPS_PROXY ?? process.env.https_proxy;
const proxy = proxyUrl && new URL(proxyUrl);
const server = await createServer({
  root: demos,
  configFile: join(demos, 'vite.config.ts'),
  cacheDir: `${out}-vite`, // keeps a running dev server's cache intact
  server: { hmr: false },
});
await server.listen();

async function capture(browser, model, dir) {
  const page = await browser.newPage({ viewport: { width: 900, height: 640 } });
  page.on('pageerror', (error) => console.error(model, error.message));
  await page.addInitScript(installClock);
  await page.goto(`http://localhost:${server.httpServer.address().port}/pck/`);
  await page.getByTestId('package-add').locator('input[type="file"]').setInputFiles(packages.split(','));
  const slots = packages.split(',').filter((path) => /\.pck$/i.test(path)).length;
  // A model opened too early silently misses effects from the later packages.
  await page.waitForFunction((n) => window.__autoangelPck?.getSlots().length >= n, slots);
  await page.locator('input[class*="filterInput"]').fill(model);
  await page.locator('[class*="treeItem"]').filter({ hasText: model }).first().click();
  const canvas = page.locator('canvas').first();
  await canvas.waitFor();
  await page.waitForTimeout(Number(waitSec) * 1000); // the viewer has no signal for loaded effects

  const [yaw, pitch] = rotate.split(',').map(Number);
  const box = await canvas.boundingBox();
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  // OrbitControls: a drag over the canvas height is a full turn.
  await page.mouse.move(x - (yaw / 360) * box.height, y + (pitch / 360) * box.height, { steps: 5 });
  await page.mouse.up();

  await page.evaluate(() => window.__freeze());
  await page.waitForFunction(() => window.__frozen(), undefined, { polling: 50 });
  await page.evaluate(() => {
    for (let i = 0; i < 60; i++) window.__step(16); // let the camera damping settle
  });
  mkdirSync(dir, { recursive: true });
  for (let i = 0; i < Number(frames); i++) {
    const url = await page.evaluate((ms) => {
      window.__step(ms / 2);
      window.__step(ms / 2);
      return document.querySelector('canvas').toDataURL('image/png');
    }, Number(stepMs));
    writeFileSync(join(dir, `${String(i).padStart(4, '0')}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
  await page.close();
}

try {
  const browser = await chromium.launch({
    executablePath: browserPath || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    proxy: proxy && {
      server: proxy.origin,
      username: decodeURIComponent(proxy.username),
      password: decodeURIComponent(proxy.password),
      bypass: 'localhost',
    },
  });
  for (const [i, model] of models.entries()) await capture(browser, model, join(out, String(i)));
  await browser.close();
} finally {
  await server.close();
}
