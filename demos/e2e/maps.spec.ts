import { execFileSync } from 'child_process';
import { copyFileSync, readdirSync, readFileSync, truncateSync, utimesSync } from 'fs';
import { dirname, join, relative, sep } from 'path';
import { expect, test, type Page } from '@playwright/test';
import { FONT_CSS, SHOT, callTool, gotoPath } from './helpers';
import { EFFECT, MODEL, writeMapFixture } from './map-fixture';
import { MockRelay } from './share-relay-mock';

let folder: string;
test.beforeEach(() => {
  folder = writeMapFixture(test.info().outputPath(), 'hill', ['gate.lmd', 'tower.lmd']);
});

async function openFolder(page: Page) {
  await page.goto(gotoPath('/maps/'));
  await page.getByTestId('maps-folder').setInputFiles(folder);
  await expect(page.locator('[data-map=hill]')).toBeVisible();
}

/** Where the outline of the selected object is on the canvas; null without one. */
function outline(page: Page) {
  return page.getByTestId('map-canvas').locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const { width, height } = canvas;
    const context = new OffscreenCanvas(width, height).getContext('2d')!;
    context.drawImage(canvas, 0, 0);
    const { data } = context.getImageData(0, 0, width, height);
    let [left, right] = [Infinity, -Infinity];
    for (let i = 0; i < data.length; i += 4) {
      if (Math.abs(data[i] - 255) + Math.abs(data[i + 1] - 157) + Math.abs(data[i + 2] - 46) > 12) continue;
      left = Math.min(left, (i / 4) % width);
      right = Math.max(right, (i / 4) % width);
    }
    return left > right ? null : { left, right };
  });
}

/** Let the page choose the folder `name`, which has the map `hill` and its copy `second`, only good for the list. A real folder needs a person. */
async function provideFolder(page: Page, name: string) {
  const files = ['hill.trn2', 'hill.t2bk', 'hill.ecwld', 'hill.ecbsd', 'bsdata/1.dat']
    .map((file) => [file, [...readFileSync(join(folder, 'maps/hill', file))]] as const);
  await page.evaluate(async ({ name, files }) => {
    const storage = await navigator.storage.getDirectory();
    const client = await storage.getDirectoryHandle(name, { create: true });
    const element = await client.getDirectoryHandle('element', { create: true });
    const maps = await element.getDirectoryHandle('maps', { create: true });
    for (const map of ['hill', 'second']) {
      const own = await maps.getDirectoryHandle(map, { create: true });
      const data = await own.getDirectoryHandle('bsdata', { create: true });
      for (const [file, bytes] of files) {
        const handle = await (file.startsWith('bsdata/') ? data : own)
          .getFileHandle(file.replace('bsdata/', '').replace('hill', map), { create: true });
        const writable = await handle.createWritable();
        await writable.write(new Uint8Array(bytes));
        await writable.close();
      }
    }
    window.showDirectoryPicker = async () => client;
  }, { name, files });
}

test('shows how many maps of the folder are read', async ({ page }) => {
  await page.goto(gotoPath('/maps/'));
  await provideFolder(page, 'Client');
  // The second map waits for the test.
  await page.evaluate(() => {
    const values = FileSystemDirectoryHandle.prototype.values;
    let listed = 0;
    FileSystemDirectoryHandle.prototype.values = async function* () {
      if (['hill', 'second'].includes(this.name) && ++listed === 2) {
        await new Promise((go) => window.addEventListener('test-go', go, { once: true }));
      }
      yield* values.call(this);
    };
  });

  await page.getByRole('button', { name: 'Open game folder' }).click();
  await expect(page.getByRole('progressbar')).toHaveText('Reading maps · 1 of 2');
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50');
  await expect(page.getByRole('button', { name: 'Open game folder' })).toBeDisabled();
  await page.evaluate(() => window.dispatchEvent(new Event('test-go')));
  await expect(page.locator('[data-map]')).toHaveCount(2);

  // Nothing changes if the user closes the picker.
  await page.evaluate(() => {
    window.showDirectoryPicker = () => Promise.reject(new DOMException('Closed', 'AbortError'));
  });
  await page.getByRole('button', { name: 'Change folder' }).click();
  await page.getByRole('button', { name: 'Open game folder' }).click();
  await expect(page.getByRole('button', { name: 'Open game folder' })).toBeEnabled();
  await expect(page.getByRole('alert')).toBeHidden();
  await page.getByRole('button', { name: 'Back to maps' }).click();
  await page.locator('[data-map=hill]').click();
  await expect(page.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
});

test('returns to folders from the history', async ({ page }) => {
  // The browser asks the user again, unless told to allow every visit.
  await page.addInitScript(() => {
    const permission = () => localStorage.getItem('test-permission') as PermissionState;
    FileSystemHandle.prototype.queryPermission = async () => permission() ?? 'prompt';
    FileSystemHandle.prototype.requestPermission = async () => permission() ?? 'granted';
  });
  const allow = (state: PermissionState) =>
    page.evaluate((state) => localStorage.setItem('test-permission', state), state);
  const cards = page.getByTestId('session-card');
  const main = page.getByRole('main');
  const rail = page.getByLabel('Session history');
  const fixFonts = () => page.addStyleTag({ content: FONT_CSS });
  const settled = page.locator('[data-settled]');

  await page.goto(gotoPath('/maps/'));
  await fixFonts();
  await expect(main).toHaveScreenshot('start-first.png', SHOT);
  await expect(rail).toHaveScreenshot('history-empty.png', SHOT);
  await provideFolder(page, 'Old client');
  await page.getByRole('button', { name: 'Open game folder' }).click();
  await page.locator('[data-map=hill]').click();
  await expect(settled).toBeVisible({ timeout: 15000 });
  await expect(page).toHaveURL(/map=hill&eye=/);
  const place = new URL(page.url()).hash;

  // The address stays when the page is reloaded.
  await page.reload();
  await page.getByRole('button', { name: 'Resume hill' }).click();
  await expect(settled).toBeVisible({ timeout: 15000 });
  expect(new URL(page.url()).hash).toBe(place);

  await page.goto('about:blank');
  await page.goto(gotoPath('/maps/'));
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('Old client');
  await expect(cards).toContainText('hill · 2 maps');
  page.once('dialog', (dialog) => dialog.accept('PW 1.5.5'));
  await cards.getByRole('button', { name: 'Rename session' }).click();
  await expect(cards).toContainText('PW 1.5.5');
  await fixFonts();
  await expect(main).toHaveScreenshot('start-resume.png', SHOT);

  await provideFolder(page, 'New client');
  await page.getByRole('button', { name: 'Open another folder' }).click();
  await expect(page.locator('[data-map]')).toHaveCount(2);
  await page.getByRole('button', { name: 'Change folder' }).click();
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('New client');
  await expect(main).toHaveScreenshot('start-change.png', SHOT);
  await cards.first().hover();
  await expect(rail).toHaveScreenshot('history.png', SHOT);
  await cards.filter({ hasText: 'PW 1.5.5' }).click();
  await expect(settled).toBeVisible({ timeout: 15000 });
  expect(new URL(page.url()).hash).toBe(place);

  await allow('granted');
  await page.reload();
  await expect(settled).toBeVisible({ timeout: 15000 });
  expect(new URL(page.url()).hash).toBe(place);

  await allow('denied');
  await page.reload();
  await page.getByRole('button', { name: 'Resume hill' }).click();
  await expect(page.getByRole('alert')).toContainText('not allowed');
  await cards.filter({ hasText: 'PW 1.5.5' }).getByRole('button', { name: 'Forget session' }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('New client');
});

test('opens a folder that the page may not read itself', async ({ page }) => {
  await page.goto(gotoPath('/maps/'));
  const choose = async (button: string) => {
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: button }).click();
    await (await chooser).setFiles(folder);
    await expect(page.locator('[data-map=hill]')).toBeVisible();
  };
  await choose('Folder doesn’t open?');
  // The same way is used from then on.
  await page.getByRole('button', { name: 'Change folder' }).click();
  await choose('Open game folder');
});

test('shows that the folder is being read until it opens or the choice is cancelled', async ({ page }) => {
  // As in Firefox and Safari, where only the browser can read a folder.
  await page.addInitScript(() => { delete window.showDirectoryPicker; });
  await page.goto(gotoPath('/maps/'));
  const choose = async (button: string) => {
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: button }).click();
    return chooser;
  };
  const reading = page.getByText('Reading the folder…');

  await choose('Open game folder');
  await expect(reading).toBeVisible();
  await page.getByTestId('maps-folder').dispatchEvent('cancel');
  await expect(reading).toBeHidden();

  // The browser may tell nothing if the user declines, so the button has to open the picker again.
  await choose('Open game folder');
  const first = await choose('Open game folder');
  await expect(reading).toBeVisible();
  await first.setFiles(folder);
  await expect(page.locator('[data-map=hill]')).toBeVisible();

  const second = await choose('Change folder');
  await expect(reading).toBeVisible();
  await expect(page.locator('[data-map=hill]')).toBeVisible();
  await second.setFiles(folder);
  await expect(page.getByRole('button', { name: 'Change folder' })).toBeVisible();
});

for (const [device, viewport] of [
  ['desktop', { width: 1280, height: 800 }],
  ['phone', { width: 390, height: 844 }],
] as const) {
  test(`opens a map and finds a building on a ${device}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openFolder(page);
    await page.locator('[data-map=hill]').click();
    await expect(page.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('footer')).toContainText(device === 'phone' ? /KB loaded/ : /2 buildings · .* KB loaded/);

    await page.getByTestId('map-search').fill('tower');
    await page.getByTestId('map-result').click();
    const card = page.getByTestId('map-selection');
    await expect(card).toHaveAttribute('data-export-id', '2');
    await expect(page).toHaveURL(/map=hill&eye=.*&id=2$/);

    // The link leads to the same building; the folder has to be picked again.
    await page.reload();
    await page.getByTestId('maps-folder').setInputFiles(folder);
    await expect(card).toHaveAttribute('data-export-id', '2');
    // Escape closes only the popover, then the card.
    await page.getByRole('button', { name: 'Agent', exact: true }).click();
    const popover = page.getByRole('dialog', { name: 'Agent access' });
    await expect(popover).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(popover).toBeHidden();
    await expect(card).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(card).toBeHidden();
  });
}

test('shows water around the hill', async ({ page }) => {
  await openFolder(page);
  const picture = page.locator('[data-map=hill] canvas');
  const blueness = (x: number, y: number) => picture.evaluate((canvas: HTMLCanvasElement, [u, v]) => {
    const at = [Math.floor(u * canvas.width), Math.floor(v * canvas.height)];
    const [red, , blue] = canvas.getContext('2d')!.getImageData(at[0], at[1], 1, 1).data;
    return blue - red;
  }, [x, y]);
  await expect.poll(() => blueness(0.05, 0.05), { timeout: 15000 }).toBeGreaterThan(25);
  expect(await blueness(0.45, 0.45)).toBeLessThan(0);

  // The same in 3D, straight from above.
  await page.goto(gotoPath('/maps/') + '#map=hill&eye=0,300,-1&target=0,60,0');
  await page.reload();
  await page.getByTestId('maps-folder').setInputFiles(folder);
  await expect(page.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
  const bluenessIn3D = (offset: number) => page.getByTestId('map-canvas').locator('canvas').evaluate((canvas: HTMLCanvasElement, d) => {
    const copy = document.createElement('canvas');
    [copy.width, copy.height] = [canvas.width, canvas.height];
    const context = copy.getContext('2d')!;
    context.drawImage(canvas, 0, 0);
    const [red, , blue] = context.getImageData(canvas.width / 2 + d * canvas.height, (0.5 + d) * canvas.height, 1, 1).data;
    return blue - red;
  }, offset);
  expect(await bluenessIn3D(0.42)).toBeGreaterThan(20);
  expect(await bluenessIn3D(0.05)).toBeLessThan(0);
});

test('plays an effect where the map places it', async ({ page }) => {
  const redness = () => page.getByTestId('map-canvas').locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const copy = document.createElement('canvas');
    [copy.width, copy.height] = [canvas.width, canvas.height];
    const context = copy.getContext('2d')!;
    context.drawImage(canvas, 0, 0);
    const [red, , blue] = context.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data;
    return red - blue;
  });
  const [x, y, z] = EFFECT;
  copyFileSync(join(import.meta.dirname, 'fixtures', 'glow.pck'), join(folder, 'gfx.pck'));
  await page.goto(gotoPath('/maps/') + `#map=hill&eye=0,${y},${z - 100}&target=${x},${y},${z}`);
  await page.getByTestId('maps-folder').setInputFiles(folder);
  await expect(page.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
  await expect.poll(redness, { timeout: 10000 }).toBeGreaterThan(150);
});

test('animates a model where the map places it', async ({ page }) => {
  /** Pixels in the middle of the picture, where the model covers the sky. */
  const middle = () => page.getByTestId('map-canvas').locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const copy = document.createElement('canvas');
    [copy.width, copy.height] = [canvas.width, canvas.height];
    const context = copy.getContext('2d')!;
    context.drawImage(canvas, 0, 0);
    const side = Math.round(canvas.height / 2);
    const { data } = context.getImageData((canvas.width - side) / 2, (canvas.height - side) / 2, side, side);
    const pixels = Array.from({ length: side * side }, (_, i) => data.slice(i * 4, i * 4 + 3).join());
    return { covered: pixels.filter((pixel) => pixel !== pixels[0]).length / pixels.length, picture: pixels.join(' ') };
  });
  const [x, y, z] = MODEL;
  copyFileSync(join(import.meta.dirname, 'fixtures', 'placed_npc.pck'), join(folder, 'models.pck'));
  await page.goto(gotoPath('/maps/') + `#map=hill&eye=${x},${y + 1},${z - 4}&target=${x},${y + 1},${z}`);
  await page.getByTestId('maps-folder').setInputFiles(folder);
  await expect(page.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
  await expect.poll(async () => (await middle()).covered, { timeout: 10000 }).toBeGreaterThan(0.1);
  const { picture } = await middle();
  await expect.poll(async () => (await middle()).picture, { timeout: 10000 }).not.toBe(picture);
});

/** How blue the middle of the picture is, compared to red. */
const blueness3D = (page: Page) => page.getByTestId('map-canvas').locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
  const copy = document.createElement('canvas');
  [copy.width, copy.height] = [canvas.width, canvas.height];
  const context = copy.getContext('2d')!;
  context.drawImage(canvas, 0, 0);
  const [red, , blue] = context.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data;
  return blue / Math.max(1, red);
});

test('changes day to night once its light has loaded, and back', async ({ context }) => {
  writeMapFixture(test.info().outputPath(), 'hill', ['gate.lmd', 'tower.lmd'], true);
  await MockRelay.install(context);
  const host = await context.newPage();
  await openFolder(host);
  await host.getByTestId('share-toggle').click();
  await host.getByTestId('share-start').click();
  await host.getByTestId('share-confirm-start').click();
  const link = await host.getByLabel('Share invite link').inputValue();

  const page = await context.newPage();
  let release!: () => void;
  const released = new Promise<void>((resolve) => { release = resolve; });
  let asked = false;
  await page.route((url) => url.searchParams.get('name') === 'hill.t2lm1', async (route) => {
    asked = true;
    await released;
    await route.fallback();
  });
  await page.goto(`${gotoPath('/maps/')}${new URL(link).hash}&map=hill&eye=60,90,-60&target=60,30,-20`);
  await expect(page.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
  const time = page.getByRole('group', { name: 'Time on the map' });
  const [day, night] = [time.getByRole('button', { name: 'Day' }), time.getByRole('button', { name: 'Night' })];
  await expect(day).toHaveAttribute('aria-pressed', 'true');
  expect(asked).toBe(false);
  expect(await blueness3D(page)).toBeLessThan(1.2);

  await night.focus();
  await page.keyboard.press('Enter');
  await expect(night).toHaveAttribute('aria-pressed', 'true');
  await expect(day).toHaveAttribute('aria-pressed', 'false');
  await expect(night).toHaveAttribute('aria-busy', 'true');
  await expect.poll(() => asked).toBe(true);
  // The day stays meanwhile.
  await page.waitForTimeout(1000);
  await expect(night).toHaveAttribute('aria-busy', 'true');
  expect(await blueness3D(page)).toBeLessThan(1.2);

  release();
  await expect(night).toHaveAttribute('aria-busy', 'false');
  await expect.poll(() => blueness3D(page), { timeout: 15000 }).toBeGreaterThan(3);
  await day.focus();
  await page.keyboard.press('Space');
  await expect(day).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => blueness3D(page), { timeout: 15000 }).toBeLessThan(1.2);
});

test('changes day to night on a map with broken light of the night', async ({ page }) => {
  writeMapFixture(test.info().outputPath(), 'hill', [], true);
  truncateSync(`${folder}/maps/hill/hill.t2lm1`, 20);
  // Towards the sky, which has the color of the fog.
  await page.goto(gotoPath('/maps/') + '#map=hill&eye=60,90,-60&target=60,95,0');
  await page.getByTestId('maps-folder').setInputFiles(folder);
  await expect(page.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
  const night = page.getByRole('button', { name: 'Night' });
  expect(await blueness3D(page)).toBeLessThan(1.2);
  await night.click();
  await expect.poll(() => blueness3D(page), { timeout: 15000 }).toBeGreaterThan(3);
  await expect(night).toHaveAttribute('aria-busy', 'false');
});

test('guest opens a shared map', async ({ context }) => {
  await MockRelay.install(context);
  const host = await context.newPage();
  await openFolder(host);
  await host.getByTestId('share-toggle').click();
  await host.getByTestId('share-start').click();
  await host.getByTestId('share-confirm-start').click();
  const link = await host.getByLabel('Share invite link').inputValue();

  const guest = await context.newPage();
  const files: string[] = [];
  guest.on('request', (request) => { if (request.url().includes('/r/map-file')) files.push(request.url()); });
  await guest.goto(gotoPath('/maps/') + new URL(link).hash);
  const card = guest.locator('[data-map=hill]');
  await expect(card).toContainText('0.3 × 0.3 km');
  // The host drew the picture, so the map itself has not been downloaded.
  expect(files).toEqual([]);
  const picture = (page: Page) => page.locator('[data-map=hill] canvas').evaluate((canvas: HTMLCanvasElement) =>
    [...canvas.getContext('2d')!.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data]);
  const [seen, drawn] = [await picture(guest), await picture(host)];
  seen.forEach((value, i) => expect(Math.abs(value - drawn[i])).toBeLessThan(20));
  await card.click();
  await expect(guest.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
  await expect(guest.locator('footer')).toContainText('2 buildings');
  expect(guest.url()).toContain('share=');
});

test('guest edits a shared map, and the patch fits the files of the host', async ({ context }) => {
  copyFileSync(join(import.meta.dirname, 'fixtures', 'litmodels.pck'), join(folder, 'litmodels.pck'));
  copyFileSync(join(import.meta.dirname, 'fixtures', 'placed_npc.pck'), join(folder, 'models.pck'));
  await MockRelay.install(context);
  const host = await context.newPage();
  await openFolder(host);
  const share = async () => {
    await host.getByTestId('share-toggle').click();
    await host.getByTestId('share-start').click();
    await host.getByTestId('share-confirm-start').click();
    return new URL(await host.getByLabel('Share invite link').inputValue()).hash;
  };
  const guest = await context.newPage();
  const view = '&map=hill&eye=20,140,40&target=20,60,0';
  await guest.goto(gotoPath('/maps/') + await share() + view);
  await expect(guest.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
  const edit = guest.getByRole('button', { name: /Edit/ });
  await edit.click();

  const canvas = (await guest.getByTestId('map-canvas').boundingBox())!;
  const [x, y] = [canvas.x + canvas.width / 2, canvas.y + canvas.height / 2];
  await guest.mouse.click(x, y);
  await guest.getByTestId('map-selection').getByLabel('Rotation Y').fill('90');
  await guest.getByTestId('map-selection').getByLabel('Rotation Y').press('Enter');
  const editor = guest.getByTestId('map-editor');
  await expect(editor.getByRole('listitem').first()).toContainText('Turned tower');
  const search = editor.getByLabel('Add a model by its name or folder');
  await search.fill('npc');
  await search.press('Enter');
  await guest.mouse.click(x + 100, y + 20);
  await expect(editor.getByRole('listitem').first()).toContainText('npc.ecm');

  await expect(editor).toContainText('Send it to the host');
  // The files are not theirs.
  await expect(editor.getByRole('button', { name: /^Apply/ })).toHaveCount(0);
  await expect(editor.getByRole('link', { name: 'start page of the maps' })).toHaveAttribute('href', '../maps/');
  const [file] = await Promise.all([
    guest.waitForEvent('download'), editor.getByRole('button', { name: 'Download hill.patch' }).click(),
  ]);
  const env = { ...process.env, GIT_CEILING_DIRECTORIES: dirname(folder) };
  // It fails unless the files are the same as those that the guest has changed.
  execFileSync('git', ['apply', '--check', '--include=maps/*', await file.path()], { cwd: folder, env });
  expect(readFileSync(await file.path(), 'latin1')).toContain('b/litmodels/hill/tower.bmd');

  // The edits are kept for the next session too.
  await guest.reload();
  await expect(edit).toHaveText('Edited \u00b7 2', { timeout: 15000 });
});

test('shows the ground before the water, and opens when the water comes first', async ({ context }) => {
  await MockRelay.install(context);
  const host = await context.newPage();
  await openFolder(host);
  await host.getByTestId('share-toggle').click();
  await host.getByTestId('share-start').click();
  await host.getByTestId('share-confirm-start').click();
  const link = await host.getByLabel('Share invite link').inputValue();
  const address = gotoPath('/maps/') + new URL(link).hash + '&map=hill';

  /** Open the map with one of its files held back until the returned function is called. */
  async function openWithout(file: string) {
    let release!: () => void;
    const released = new Promise<void>((resolve) => { release = resolve; });
    const guest = await context.newPage();
    const isHeld = (url: URL) => url.searchParams.get('name') === file;
    await guest.route(isHeld, async (route) => { await released; await route.fallback(); });
    await guest.goto(address);
    return { guest, release };
  }

  const dry = await openWithout('bsdata/1.dat');
  await expect(dry.guest.locator('main[data-state=partial]')).toBeVisible({ timeout: 15000 });
  await expect(dry.guest.locator('footer')).toContainText('Loading water');
  // The host's picture is under the parts of the plan that are not loaded.
  const opacity = () => dry.guest.getByTestId('plan-preview').evaluate((canvas: HTMLCanvasElement) =>
    canvas.getContext('2d')!.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[3]);
  await expect.poll(opacity).toBe(255);
  dry.release();
  await expect(dry.guest.locator('[data-settled]')).toBeVisible({ timeout: 15000 });

  const flat = await openWithout('hill.t2bk');
  await flat.guest.waitForTimeout(1500);
  await expect(flat.guest.locator('main[data-state=loading]')).toBeVisible();
  flat.release();
  await expect(flat.guest.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
});

test('pulls, turns and zooms the map by mouse', async ({ page }) => {
  await openFolder(page);
  await page.locator('[data-map=hill]').click();
  await expect(page.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
  const canvas = page.getByTestId('map-canvas');
  const eye = () => new URL(page.url()).hash.match(/eye=[^&]*/)?.[0];
  await expect.poll(eye).toBeTruthy();

  const actions = [
    () => canvas.dragTo(canvas, { sourcePosition: { x: 600, y: 400 }, targetPosition: { x: 500, y: 350 } }),
    async () => {
      await page.mouse.down({ button: 'right' });
      await page.mouse.move(600, 420);
      await page.mouse.up({ button: 'right' });
    },
    () => page.mouse.wheel(0, -200),
  ];
  for (const act of actions) {
    const before = eye();
    await act();
    await expect.poll(eye).not.toBe(before);
  }
  await expect(page.getByTestId('map-selection')).toBeHidden();
});

test('lowers the camera by the slider, then flies by keys', async ({ page }) => {
  await openFolder(page);
  await page.locator('[data-map=hill]').click();
  await expect(page.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
  const eye = () => new URL(page.url()).hash.match(/eye=([^&]*)/)?.[1].split(',').map(Number) ?? [];
  await expect.poll(eye).toHaveLength(3);
  const [x, y, z] = eye();

  const slider = page.getByLabel('Camera height');
  const { width, height } = (await slider.boundingBox())!;
  await slider.click({ position: { x: width / 2, y: height - 2 } });
  await expect.poll(() => eye()[1]).toBeLessThan(y / 2);
  expect(eye()[0]).toBeCloseTo(x, 1);
  expect(eye()[2]).toBeCloseTo(z, 1);

  const lowered = await slider.inputValue();
  await page.keyboard.down('KeyE');
  await expect.poll(() => slider.inputValue().then(Number)).toBeGreaterThan(Number(lowered));
  await page.keyboard.up('KeyE');
});

test('goes back to the maps while one is loading', async ({ page, context }) => {
  // The parser never arrives, so the map keeps loading.
  await context.route('**/autoangel_bg.wasm', () => {});
  await openFolder(page);
  await page.locator('[data-map=hill]').click();
  await expect(page.locator('main[data-state=loading]')).toBeVisible();
  await page.getByRole('link', { name: '‹ Maps' }).click({ timeout: 3000 });
  await expect(page.locator('[data-map=hill]')).toBeVisible();
});

test('opens a map with broken water', async ({ page }) => {
  truncateSync(`${folder}/maps/hill/bsdata/1.dat`, 20);
  await openFolder(page);
  await page.locator('[data-map=hill]').click();
  await expect(page.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
});

test('reports a broken map', async ({ page }) => {
  truncateSync(`${folder}/maps/hill/hill.t2bk`, 200);
  await openFolder(page);
  await page.locator('[data-map=hill]').click();
  await expect(page.locator('main[data-state=error]')).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('t2bk');
});

test('agent opens a map, finds a building, looks at it and takes a picture', async ({ page }) => {
  // The tools are called directly, so the relay's page has nothing to do.
  await page.route('**/webmcp-local-relay@*/**', (route) => route.fulfill({
    body: '<html><head></head></html>', contentType: 'text/html', headers: { 'Access-Control-Allow-Origin': '*' },
  }));
  await openFolder(page);
  await page.getByRole('button', { name: 'Agent', exact: true }).click();
  await page.getByRole('button', { name: 'Allow access' }).click();
  await expect(page.locator('iframe[title="Agent relay"]')).toHaveCount(1);
  await page.keyboard.press('Escape');

  expect(await callTool(page, 'list_maps')).toEqual({ maps: ['hill'], openMap: null });
  expect(await callTool(page, 'screenshot')).toMatchObject({ isError: true, content: [{ text: 'No map is open.' }] });
  await callTool(page, 'open_map', { name: 'hill' });
  const { buildings } = await callTool(page, 'find_buildings', { query: 'tower' });
  expect(buildings).toMatchObject([{ id: 2, path: expect.stringMatching(/^litmodels\/hill\/.*tower/) }]);

  await callTool(page, 'show_building', { id: 2 });
  await expect(page.getByTestId('map-selection')).toHaveAttribute('data-export-id', '2');
  expect((await callTool(page, 'list_maps')).openMap.selectedBuilding).toEqual(buildings[0]);

  const [x, y, z] = buildings[0].position;
  // A ray straight down finds the same ground as the relief in the files.
  const { height } = await callTool(page, 'get_ground_height', { x: 20, z: -30 });
  const above = await callTool(page, 'set_camera', { eye: [20, height + 50, -30.1], target: [20, height, -30] });
  expect(above.camera.target[1]).toBeCloseTo(height, 0);

  const { camera } = await callTool(page, 'set_camera', { eye: [x, y + 40, z - 60], target: [x, y, z] });
  expect(camera.eye).toEqual([x, y + 40, z - 60].map((v) => expect.closeTo(v, 0)));
  const { content } = await callTool(page, 'screenshot');
  // Only the picture: nothing was left to load.
  expect(content).toEqual([{ type: 'image', mimeType: 'image/webp', data: expect.any(String) }]);
  await expect(page.locator('[data-settled]')).toBeVisible();

  // The access goes on when the user returns to the list of maps.
  await page.getByRole('link', { name: 'Maps' }).last().click();
  await expect(page.locator('[data-map=hill]')).toBeVisible();
  expect(await callTool(page, 'list_maps')).toEqual({ maps: ['hill'], openMap: null });
});

test('adds, moves, turns and deletes models, and the patch has them', async ({ page }) => {
  await page.addInitScript((css) => addEventListener('DOMContentLoaded', () => {
    document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
  }), FONT_CSS);
  copyFileSync(join(import.meta.dirname, 'fixtures', 'placed_npc.pck'), join(folder, 'models.pck'));
  // Over the top of the hill, away from the model of the map.
  const open = async () => {
    await page.goto('about:blank');
    await page.goto(gotoPath('/maps/') + '#map=hill&eye=20,75,40&target=20,57,20');
    await page.getByTestId('maps-folder').setInputFiles(folder);
    await expect(page.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
  };
  const editor = page.getByTestId('map-editor');
  const card = page.getByTestId('model-selection');
  const steps = editor.getByRole('listitem');
  const canvas = page.getByTestId('map-canvas');
  const box = async () => (await canvas.boundingBox())!;
  const middle = async () => { const b = await box(); return [b.x + b.width / 2, b.y + b.height / 2] as const; };
  /** The camera looks down at the model, so its feet are a little below the middle of its body. */
  const body = async () => { const [x, y] = await middle(); return [x, y - 16] as const; };
  const position = async () => (await card.locator('dd').first().innerText()).split(',').map(parseFloat);

  await open();
  const edit = page.getByRole('button', { name: /Edit/ });
  await expect(edit).toHaveScreenshot('edit-button.png', SHOT);
  await edit.click();
  const download = editor.getByRole('button', { name: /Download/ });
  await expect(download).toBeDisabled();
  await expect(editor).toHaveScreenshot('editor-empty.png', SHOT);

  const search = editor.getByLabel('Add a model by its name or folder');
  await search.fill('npc');
  await expect(editor.getByRole('list').first()).toHaveScreenshot('add-model-results.png', SHOT);
  await search.press('Enter');
  await expect(editor).toContainText('Click the map to place');
  await expect(editor).toHaveScreenshot('editor-placing.png', SHOT);
  await page.keyboard.press('Escape');
  await expect(search).toBeVisible();
  await search.fill('npc');
  await search.press('Enter');
  const url = page.url();
  await page.mouse.click(...await middle());
  await expect(card).toHaveAttribute('data-export-id', '-1');
  const placed = await position();
  expect([placed[0], placed[2]]).toEqual([expect.closeTo(20, -1), expect.closeTo(20, -1)]);
  await expect(page.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
  await expect(card).toHaveScreenshot('model-card.png', { ...SHOT, mask: [card.locator('dd').first(), card.getByLabel('Height')] });

  // Deselected and found again by a click on it.
  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();
  await expect(async () => {
    await page.mouse.click(...await body());
    await expect(card).toBeVisible({ timeout: 300 });
  }).toPass();
  await expect.poll(() => outline(page)).not.toBeNull();

  const [x, y] = await body();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 20, { steps: 4 });
  await page.mouse.up();
  await expect(steps.first()).toContainText('Moved npc.ecm');
  const moved = await position();
  // The camera looks to the south.
  expect(moved[0]).toBeLessThan(placed[0] - 1);
  expect(page.url()).toBe(url);

  await expect(card.getByLabel('Animation')).toHaveValue('');
  await card.getByLabel('Animation').selectOption('stand');
  await expect(steps.first()).toContainText('Changed the animation of npc.ecm');
  await editor.getByRole('button', { name: 'Undo' }).click();
  await expect(card.getByLabel('Animation')).toHaveValue('');

  await card.getByLabel('Rotation Y').fill('90');
  await card.getByLabel('Rotation Y').press('Enter');
  await expect(steps.first()).toContainText('Turned npc.ecm');
  await card.getByLabel('Height').fill(String(moved[1] + 3));
  await expect(steps).toHaveCount(4);
  await card.getByLabel('Height').press('Enter');
  await expect(steps.first()).toContainText('Changed the height of npc.ecm');
  await editor.getByRole('button', { name: 'Undo' }).click();
  await editor.getByRole('button', { name: 'Undo' }).click();
  await expect(editor).toHaveScreenshot('editor-steps.png', { ...SHOT, mask: [editor.locator('li time, li span:last-child')] });
  await expect(card.getByLabel('Rotation Y')).not.toHaveValue('90');

  // The edits are kept, and shown only while editing.
  await open();
  const versions = page.getByRole('group', { name: 'Shown version' });
  await expect(edit).toHaveText('Edited · 1');
  await expect(versions).toHaveScreenshot('versions-original.png', SHOT);
  await page.mouse.click(x + 60, y + 20);
  await expect(card).toBeHidden();
  await edit.click();
  await page.mouse.move(0, 0);
  await expect(versions).toHaveScreenshot('versions-edited.png', SHOT);
  await expect(steps).toHaveCount(5);
  await editor.getByRole('button', { name: 'Redo' }).click();
  const [file] = await Promise.all([page.waitForEvent('download'), download.click()]);
  expect(file.suggestedFilename()).toBe('hill.patch');
  // The folder is inside the repository, whose root git would take for the paths.
  const env = { ...process.env, GIT_CEILING_DIRECTORIES: dirname(folder) };
  execFileSync('git', ['apply', await file.path()], { cwd: folder, env });
  utimesSync(`${folder}/maps/hill/hill.ecwld`, 1, 1);

  // Now the map has the model itself, and it can be deleted.
  await open();
  await expect(versions).toBeHidden();
  await edit.click();
  await expect(async () => {
    await page.mouse.click(x + 60, y + 20);
    await expect(card).toBeVisible({ timeout: 300 });
  }).toPass();
  expect(Number(await card.getAttribute('data-export-id'))).toBeGreaterThan(2);
  expect((await position())[0]).toBeCloseTo(moved[0], 0);
  await expect(card.getByLabel('Rotation Y')).toHaveValue('90');
  await card.getByRole('button', { name: 'Delete' }).click();
  await expect(card).toBeHidden();
  await expect(steps.first()).toContainText('Deleted npc.ecm');
});

test('agent adds and moves a model once allowed', async ({ page }) => {
  copyFileSync(join(import.meta.dirname, 'fixtures', 'placed_npc.pck'), join(folder, 'models.pck'));
  await page.route('**/webmcp-local-relay@*/**', (route) => route.fulfill({
    body: '<html><head></head></html>', contentType: 'text/html', headers: { 'Access-Control-Allow-Origin': '*' },
  }));
  await page.goto(gotoPath('/maps/') + '#map=hill&eye=20,75,40&target=20,57,20');
  await page.getByTestId('maps-folder').setInputFiles(folder);
  await expect(page.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
  await page.getByRole('button', { name: 'Agent', exact: true }).click();
  await page.getByRole('button', { name: 'Allow access' }).click();
  await expect(page.locator('iframe[title="Agent relay"]')).toHaveCount(1);

  const { files: [path] } = await callTool(page, 'find_model_files', { query: 'npc' });
  const add = { title: 'Put a guard', changes: [{ action: 'add', path, x: 20, z: 20, turn: 45 }] };
  expect(await callTool(page, 'change_models', add))
    .toMatchObject({ isError: true, content: [{ text: expect.stringContaining('Let agents change files') }] });
  await page.getByLabel('Let agents change files').check();
  await page.keyboard.press('Escape');

  const { height } = await callTool(page, 'get_ground_height', { x: 20, z: 20 });
  const { models: [guard] } = await callTool(page, 'change_models', add);
  expect(guard).toMatchObject({ id: -1, path, position: [20, expect.closeTo(height, 1), 20], turn: 45 });
  const steps = page.getByTestId('map-editor').getByRole('listitem');
  await expect(steps).toHaveText([/^Agent: Put a guard/, /^Original map/]);
  // The model is loaded, so it has bounds.
  await expect.poll(async () => (await callTool(page, 'find_models', { near: { x: 20, z: 20, radius: 1 } })).models[0]?.bounds)
    .toMatchObject({ min: [expect.any(Number), expect.closeTo(height, 0), expect.any(Number)] });

  await callTool(page, 'change_models', { title: 'Move it', changes: [{ action: 'change', id: guard.id, x: 22 }] });
  await expect(steps).toHaveCount(3);
  expect(await callTool(page, 'undo_change')).toEqual({ undone: 'Move it' });
  await page.getByRole('button', { name: 'Original', exact: true }).click();
  expect((await callTool(page, 'list_maps')).openMap.edits)
    .toEqual({ editing: false, changesAllowed: true, changedModels: 1, changedBuildings: 0, lastStep: { title: 'Put a guard', byAgent: true } });
  expect((await callTool(page, 'find_models')).models).toHaveLength(1);
});

test('shows colliders, which follow an edited building', async ({ page }) => {
  copyFileSync(join(import.meta.dirname, 'fixtures', 'litmodels.pck'), join(folder, 'litmodels.pck'));
  await page.goto(gotoPath('/maps/') + '#map=hill&eye=20,140,40&target=20,60,0');
  await page.getByTestId('maps-folder').setInputFiles(folder);
  await expect(page.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
  /** How many pixels are as blue as the box around the tower. */
  const countBlue = () => page.getByTestId('map-canvas').locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const { width, height } = canvas;
    const context = new OffscreenCanvas(width, height).getContext('2d')!;
    context.drawImage(canvas, 0, 0);
    const { data } = context.getImageData(0, 0, width, height);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 2] < data[i] + 60) continue;
      // The ring and the arrow of the handles have less green.
      if (data[i + 2] > data[i + 1] + 50) continue;
      count++;
    }
    return count;
  });
  const before = await countBlue();
  const toggle = page.getByRole('button', { name: 'Colliders' });
  await toggle.click();
  await expect.poll(countBlue).toBeGreaterThan(before + 1000);

  await page.getByRole('button', { name: /Edit/ }).click();
  const { x, y, width, height } = (await page.getByTestId('map-canvas').boundingBox())!;
  await page.mouse.click(x + width / 2, y + height / 2);
  const card = page.getByTestId('map-selection');
  await expect(card).toContainText('tower');
  const low = await countBlue();
  // Closer to the camera.
  await card.getByLabel('Height').fill('80');
  await card.getByLabel('Height').press('Enter');
  await expect(page.getByTestId('map-editor').getByRole('listitem').first()).toContainText('Changed the height');
  await expect(page.locator('[data-settled]')).toBeVisible();
  await expect.poll(countBlue).toBeGreaterThan(low * 1.2);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(countBlue).toBeLessThan(low * 1.1);
  await card.getByLabel('Size, %').fill('150');
  await card.getByLabel('Size, %').press('Enter');
  await expect(page.getByTestId('map-editor').getByRole('listitem').first()).toContainText('Resized tower');
  await expect(page.locator('[data-settled]')).toBeVisible();
  await expect.poll(countBlue).toBeGreaterThan(low * 1.5);
  await page.getByRole('button', { name: 'Undo' }).click();

  await toggle.click();
  await expect.poll(countBlue).toBeLessThan(low / 10);
});

test('drags, turns, raises and deletes a building, and the patch has it', async ({ page }) => {
  await page.addInitScript((css) => addEventListener('DOMContentLoaded', () => {
    document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
  }), FONT_CSS);
  copyFileSync(join(import.meta.dirname, 'fixtures', 'litmodels.pck'), join(folder, 'litmodels.pck'));
  // From above the tower, to the south.
  await page.goto(gotoPath('/maps/') + '#map=hill&eye=20,140,40&target=20,60,0');
  await page.getByTestId('maps-folder').setInputFiles(folder);
  await expect(page.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
  const editor = page.getByTestId('map-editor');
  const card = page.getByTestId('map-selection');
  const steps = editor.getByRole('listitem');
  const position = async () => (await card.locator('dd').nth(1).innerText()).split(',').map(parseFloat);
  const { x: left, y: top, width, height } = (await page.getByTestId('map-canvas').boundingBox())!;
  const [x, y] = [left + width / 2, top + height / 2];

  expect(await outline(page)).toBeNull();
  await page.mouse.click(x, y);
  await expect(card).toContainText('tower');
  await expect.poll(() => outline(page)).not.toBeNull();
  const outlined = (await outline(page))!;
  await page.keyboard.press('h');
  await expect.poll(() => outline(page)).toBeNull();
  await page.keyboard.press('h');
  await expect(card.getByRole('button', { name: 'Delete' })).toBeHidden();
  await page.getByRole('button', { name: /Edit/ }).click();
  await expect(card.getByLabel('Rotation Y')).toBeVisible();
  await expect(card).toHaveScreenshot('building-card.png', SHOT);

  const url = page.url();
  const placed = await position();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 100, y + 20, { steps: 4 });
  // It moves at once.
  await expect.poll(async () => (await position())[0]).toBeLessThan(placed[0] - 5);
  await expect.poll(async () => (await outline(page))?.left).toBeGreaterThan(outlined.left + 50);
  await page.mouse.up();
  await expect(steps.first()).toContainText('Moved tower');
  expect(page.url()).toBe(url);
  const moved = await position();

  // It is found where it is now, not where it was.
  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();
  await page.mouse.click(x, y);
  await expect(card).toBeHidden();
  await page.mouse.click(x + 100, y + 20);
  await expect(card).toContainText('tower');
  expect(await position()).toEqual(moved);

  await card.getByLabel('Rotation Y').fill('90');
  await card.getByLabel('Rotation Y').press('Enter');
  await expect(steps.first()).toContainText('Turned tower');
  await expect(card.getByLabel('Rotation Y')).toHaveValue('90');
  await card.getByLabel('Height').fill(String(moved[1] + 3));
  await card.getByLabel('Height').press('Enter');
  await expect(steps.first()).toContainText('Changed the height of tower');
  await editor.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(async () => (await position())[1]).toBeCloseTo(moved[1], 1);

  await expect(editor).toHaveScreenshot('editor-patch.png', { ...SHOT, mask: [editor.locator('li time, li span:last-child')] });
  const [file] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('button', { name: 'Download hill.patch' }).click(),
  ]);
  expect(readFileSync(await file.path(), 'latin1')).toContain('b/litmodels/hill/tower.bmd');

  await card.getByRole('button', { name: 'Delete' }).click();
  await expect(card).toBeHidden();
  await expect(steps.first()).toContainText('Deleted tower');
  await expect(page.locator('footer')).not.toContainText('Loading');
  await page.mouse.click(x + 100, y + 20);
  // The other building was under it.
  await expect(card).toContainText('gate');
});

test('moves a building along an axis and turns it by its handles', async ({ page }) => {
  // On a busy machine, drawing in software makes all of this several times slower.
  test.setTimeout(90000);
  const SAVED = { timeout: 20000 };
  copyFileSync(join(import.meta.dirname, 'fixtures', 'litmodels.pck'), join(folder, 'litmodels.pck'));
  // From above the tower, to the south.
  await page.goto(gotoPath('/maps/') + '#map=hill&eye=20,140,40&target=20,60,0');
  await page.getByTestId('maps-folder').setInputFiles(folder);
  await expect(page.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
  const card = page.getByTestId('map-selection');
  const steps = page.getByTestId('map-editor').getByRole('listitem');
  const canvas = page.getByTestId('map-canvas').locator('canvas');
  const position = async () => (await card.locator('dd').nth(1).innerText()).split(',').map(parseFloat);
  const { x: left, y: top, width, height } = (await canvas.boundingBox())!;
  const [x, y] = [left + width / 2, top + height / 2];
  await page.mouse.click(x, y);
  // The end of the arrow, which appears with the editor.
  const arrow = [x - 0.17 * height, y] as const;
  /** The handles appear once the building has loaded, also after each step, and the cursor only changes as it moves. */
  const hoverHandle = (...at: readonly [x: number, y: number]) => expect(async () => {
    await page.mouse.move(x, top + 5);
    await page.mouse.move(...at);
    await expect(canvas).toHaveCSS('cursor', 'pointer', { timeout: 300 });
  }).toPass();
  await page.mouse.move(...arrow);
  await expect(canvas).not.toHaveCSS('cursor', 'pointer');
  await page.getByRole('button', { name: /Edit/ }).click();
  await expect(card.getByLabel('Rotation Y')).toBeVisible();
  await hoverHandle(...arrow);

  const placed = await position();
  await page.mouse.down();
  await page.mouse.move(arrow[0] - 80, arrow[1] + 40, { steps: 4 });
  await page.mouse.up();
  await expect(steps.first()).toContainText('Moved tower', SAVED);
  const moved = await position();
  expect(moved[0]).toBeGreaterThan(placed[0] + 3);
  expect(moved.slice(1)).toEqual(placed.slice(1));
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(position).toEqual(placed);

  // The near side of the level ring, away from the ring that is seen edge-on.
  await hoverHandle(x + 0.121 * height, y + 0.189 * height);
  await page.mouse.down();
  await page.mouse.move(x + 0.19 * height, y + 0.126 * height, { steps: 4 });
  await page.mouse.up();
  await expect(steps.first()).toContainText('Turned tower', SAVED);
  await expect(card.getByLabel('Rotation Y')).not.toHaveValue('0');

  // The upper half of the ring that faces the camera.
  await hoverHandle(x + 0.184 * height, y - 0.082 * height);
  await page.mouse.down();
  await page.mouse.move(x + 0.1 * height, y - 0.12 * height, { steps: 4 });
  await page.mouse.up();
  // It is saved only if the files of the map can be written with it.
  await expect(steps.first()).toContainText('Tilted tower', SAVED);

  const reset = card.getByRole('button', { name: 'Reset rotation' });
  await reset.click();
  await expect(card.getByLabel('Rotation Y')).toHaveValue('0');
  await expect(reset).toBeDisabled();
  expect(await position()).toEqual(placed);
});

test('a patch file can be applied from the start page, the list of maps and an open map', async ({ page }) => {
  const window = page.getByTestId('client-patch');
  const opens = async (name: string) => {
    await page.getByRole('button', { name }).click();
    await expect(window.getByRole('button', { name: /Choose a \.patch/ })).toBeVisible();
    await window.getByRole('button', { name: 'Cancel' }).click();
    await expect(window).toBeHidden();
  };
  await page.goto(gotoPath('/maps/'));
  await opens('Apply it to the game folder');
  await page.getByTestId('maps-folder').setInputFiles(folder);
  await opens('Apply a patch');
  await page.getByTestId('map-entry').click();
  await page.getByRole('button', { name: /^Edit/ }).click();
  await opens('Apply it');
  await expect(page.locator('[data-settled]')).toBeVisible({ timeout: 15000 });

  const drop = (selector: string) => page.evaluate((selector) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(['diff'], 'castle.patch'));
    const at = { dataTransfer: transfer, bubbles: true, cancelable: true };
    const target = document.querySelector(selector)!;
    target.dispatchEvent(new DragEvent('dragover', at));
    return target.dispatchEvent(new DragEvent('drop', at));
  }, selector);
  // The browser must not open the file itself.
  expect(await drop('[data-testid="map-canvas"]')).toBe(false);
  await expect(window).toContainText('castle.patch');
  await window.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('status')).toBeHidden();
  await page.goto(gotoPath('/maps/'));
  await page.getByRole('button', { name: /^Open/ }).first().waitFor();
  expect(await drop('main')).toBe(false);
  await expect(window).toContainText('castle.patch');
});

test('applies the edits to the game folder, and the map opens with them', async ({ page }) => {
  copyFileSync(join(import.meta.dirname, 'fixtures', 'litmodels.pck'), join(folder, 'litmodels.pck'));
  const view = 'eye=20,140,40&target=20,60,0';
  await page.goto(gotoPath('/maps/') + `#map=hill&${view}`);
  // Writing to a real folder needs a person.
  const files = readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map(({ parentPath, name }) => join(parentPath, name))
    .map((path) => [relative(folder, path).split(sep), readFileSync(path, 'base64')] as const);
  await page.evaluate(async (files) => {
    const root = await navigator.storage.getDirectory();
    for (const [path, data] of files) {
      let parent = root;
      for (const name of path.slice(0, -1)) parent = await parent.getDirectoryHandle(name, { create: true });
      const writable = await (await parent.getFileHandle(path.at(-1)!, { create: true })).createWritable();
      await writable.write(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)));
      await writable.close();
    }
    window.showDirectoryPicker = async () => root;
  }, files);
  await page.getByRole('button', { name: 'Open game folder to resume hill' }).click();
  await expect(page.locator('[data-settled]')).toBeVisible({ timeout: 15000 });

  const card = page.getByTestId('map-selection');
  const edit = page.getByRole('button', { name: /^Edit/ });
  const { x, y, width, height } = (await page.getByTestId('map-canvas').boundingBox())!;
  await page.mouse.click(x + width / 2, y + height / 2);
  await expect(card).toContainText('tower');
  await edit.click();
  const apply = page.getByRole('button', { name: 'Apply to the game folder' });
  await expect(apply).toBeDisabled();
  await card.getByLabel('Rotation Y').fill('90');
  await card.getByLabel('Rotation Y').press('Enter');
  await expect(edit).toHaveText('Edited · 1');
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.wheel(0, -300);
  await expect(page).not.toHaveURL(new RegExp(view));
  await expect(page.locator('[data-settled]')).toBeVisible();

  await apply.click();
  const window = page.getByTestId('client-patch');
  await expect(window).toContainText('hill.patch');
  await window.getByRole('button', { name: /Choose a folder/ }).click();
  await expect(window.getByRole('list', { name: 'Ready' })).toContainText('litmodels/hill/tower.bmd');
  const undo = page.waitForEvent('download');
  await window.getByRole('button', { name: /^Apply to \d/ }).click();
  expect((await undo).suggestedFilename()).toBe('hill-undo.diff');
  await expect(window).toContainText('The patch is applied');
  const url = page.url();
  await window.getByRole('button', { name: 'Done' }).click();

  // The map itself has the edit now, and the camera stays.
  await expect(edit).toHaveText('Edit', { timeout: 15000 });
  await expect(page.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
  expect(page.url()).toBe(url);
  await expect(card).toContainText('tower');
  await edit.click();
  await expect(card.getByLabel('Rotation Y')).toHaveValue('90');
});

test('a model dropped on the map becomes a building, and the patch has its files', async ({ page }) => {
  await page.goto(gotoPath('/maps/') + '#map=hill&eye=20,75,40&target=20,57,20');
  await page.getByTestId('maps-folder').setInputFiles(folder);
  await expect(page.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
  await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(3, 5);
    canvas.getContext('2d')!.fillRect(0, 0, 3, 5);
    const transfer = new DataTransfer();
    transfer.items.add(new File([
      'mtllib tent.mtl\nv -1 0 -1\nv 1 0 -1\nv 0 2 1\nvt 0 0\nvt 1 0\nvt 0 1\nusemtl cloth\nf 1/1 2/2 3/3\n',
    ], 'tent.obj'));
    transfer.items.add(new File(['newmtl cloth\nmap_Kd C:\\\\art\\\\cloth.png\n'], 'tent.mtl'));
    transfer.items.add(new File([await canvas.convertToBlob()], 'cloth.png', { type: 'image/png' }));
    const target = document.querySelector('[data-testid="map-canvas"]')!;
    const { x, y, width, height } = target.getBoundingClientRect();
    const at = { dataTransfer: transfer, clientX: x + width / 2, clientY: y + height / 2, bubbles: true, cancelable: true };
    target.dispatchEvent(new DragEvent('dragover', at));
    target.dispatchEvent(new DragEvent('drop', at));
  });
  const card = page.getByTestId('map-selection');
  await expect(card).toContainText('tent.bmd', { timeout: 15000 });
  await card.getByLabel('Size, %').fill('300');
  await card.getByLabel('Size, %').press('Enter');
  await expect(page.getByTestId('map-editor')).toContainText('Resized tent.bmd', { timeout: 20000 });
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download hill.patch' }).click();
  const patch = readFileSync(await (await download).path(), 'latin1');
  expect([...patch.matchAll(/^diff --git a\/(\S+)/gm)].map(([, path]) => path.replace(/[0-9a-f]{12}/, 'HASH')).sort()).toEqual([
    'building/textures/import/HASH/cloth.dds', 'litmodels/hill/tent_1.bmd', 'maps/hill/hill.ecbsd', 'maps/hill/hill.ecwld',
  ]);
});

test('agent adds and moves buildings, and the patch has them', async ({ page }) => {
  copyFileSync(join(import.meta.dirname, 'fixtures', 'litmodels.pck'), join(folder, 'litmodels.pck'));
  await page.route('**/webmcp-local-relay@*/**', (route) => route.fulfill({
    body: '<html><head></head></html>', contentType: 'text/html', headers: { 'Access-Control-Allow-Origin': '*' },
  }));
  await page.goto(gotoPath('/maps/') + '#map=hill&eye=20,75,40&target=20,57,20');
  await page.getByTestId('maps-folder').setInputFiles(folder);
  await expect(page.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
  await page.getByRole('button', { name: 'Agent', exact: true }).click();
  await page.getByRole('button', { name: 'Allow access' }).click();
  await page.getByLabel('Let agents change files').check();
  await page.keyboard.press('Escape');

  const { files: [path] } = await callTool(page, 'find_building_files', { query: 'valley' });
  const { height } = await callTool(page, 'get_ground_height', { x: 30, z: 30 });
  const { buildings: [hut, tower] } = await callTool(page, 'change_buildings', { title: 'Build a hut', changes: [
    { action: 'add', path, x: 30, z: 30, turn: 90 },
    { action: 'change', id: 2, x: 40, z: -70, size: 1.5 },
  ] });
  expect(hut).toMatchObject({ id: -1, path, position: [30, expect.closeTo(height, 1), 30], turn: 90 });
  expect(tower).toMatchObject({ id: 2, position: [40, expect.any(Number), -70], size: 1.5 });
  // They are drawn where the tool says.
  const bounds = async (id: number) => (await callTool(page, 'find_buildings', { query: String(id) })).buildings[0].bounds;
  await expect.poll(() => bounds(-1)).toEqual(hut.bounds);
  await expect.poll(() => bounds(2)).toEqual(tower.bounds);
  await callTool(page, 'show_building', { id: -1 });
  await expect(page.getByTestId('map-selection')).toContainText('hut.bmd');

  const [file] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('button', { name: 'Download hill.patch' }).click(),
  ]);
  const patch = readFileSync(await file.path(), 'latin1');
  for (const changed of ['maps/hill/hill.ecwld', 'maps/hill/hill.ecbsd', 'litmodels/hill/hut_1.bmd', 'litmodels/hill/tower.bmd']) {
    expect(patch).toContain(`diff --git a/${changed} b/${changed}`);
  }

  // The original map has them in their old places.
  await page.getByRole('button', { name: 'Original', exact: true }).click();
  await expect(page.getByTestId('map-selection')).toBeHidden();
  await expect.poll(async () => (await bounds(2))?.min[2] ?? NaN).toBeCloseTo(-9.5, 0);
  expect((await callTool(page, 'undo_change'))).toEqual({ undone: 'Build a hut' });
});

test('moves and deletes an effect by its marker, and the patch has it', async ({ page }) => {
  copyFileSync(join(import.meta.dirname, 'fixtures', 'glow.pck'), join(folder, 'gfx.pck'));
  /** Look at a point. */
  const open = async ([x, y, z]: readonly number[]) => {
    await page.goto('about:blank');
    await page.goto(gotoPath('/maps/') + `#map=hill&eye=${x},${y + 10},${z - 40}&target=${x},${y},${z}`);
    await page.getByTestId('maps-folder').setInputFiles(folder);
    await expect(page.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
  };
  const editor = page.getByTestId('map-editor');
  const card = page.getByTestId('effect-selection');
  const steps = editor.getByRole('listitem');
  const edit = page.getByRole('button', { name: /Edit/ });
  const position = async () => (await card.locator('dd').first().innerText()).split(',').map(parseFloat);
  const middle = async () => {
    const box = (await page.getByTestId('map-canvas').boundingBox())!;
    return [box.x + box.width / 2, box.y + box.height / 2] as const;
  };

  await open(EFFECT);
  await page.mouse.click(...await middle());
  await expect(card).toBeHidden();
  await edit.click();
  await page.mouse.move(...await middle());
  await expect(page.getByRole('tooltip')).toHaveText('glow.gfx');
  await page.mouse.click(...await middle());
  await expect(card).toBeVisible();
  expect(await position()).toEqual([...EFFECT]);
  // The selected marker has the color of outlines.
  await page.mouse.move(0, 0);
  await expect.poll(() => outline(page)).not.toBeNull();

  const [left, top] = await middle();
  await page.mouse.move(left, top);
  await page.mouse.down();
  await page.mouse.move(left + 80, top, { steps: 4 });
  await page.mouse.up();
  await expect(steps.first()).toContainText('Moved glow.gfx');
  const moved = await position();
  expect(moved[0]).toBeGreaterThan(EFFECT[0] + 1);
  await card.getByLabel('Rotation Y').fill('90');
  await card.getByLabel('Rotation Y').press('Enter');
  await expect(steps.first()).toContainText('Turned glow.gfx');

  const [file] = await Promise.all([
    page.waitForEvent('download'), editor.getByRole('button', { name: /Download/ }).click(),
  ]);
  const env = { ...process.env, GIT_CEILING_DIRECTORIES: dirname(folder) };
  execFileSync('git', ['apply', await file.path()], { cwd: folder, env });
  utimesSync(`${folder}/maps/hill/hill.ecwld`, 1, 1);

  await open(moved);
  await edit.click();
  await expect(async () => {
    await page.mouse.click(left, top);
    await expect(card).toBeVisible({ timeout: 300 });
  }).toPass();
  expect(await position()).toEqual(moved);
  await expect(card.getByLabel('Rotation Y')).toHaveValue('90');
  await card.getByRole('button', { name: 'Delete' }).click();
  await expect(card).toBeHidden();
  await expect(steps.first()).toContainText('Deleted glow.gfx');
  await page.mouse.click(left, top);
  await expect(card).toBeHidden();
});
