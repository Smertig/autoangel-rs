import { copyFileSync, truncateSync } from 'fs';
import { join } from 'path';
import { expect, test, type Page } from '@playwright/test';
import { callTool, gotoPath } from './helpers';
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
  // Two pages draw maps, and the light changes slowly on a slow machine.
  test.setTimeout(60000);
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
