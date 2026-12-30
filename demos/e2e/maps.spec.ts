import { truncateSync } from 'fs';
import { expect, test, type Page } from '@playwright/test';
import { gotoPath } from './helpers';
import { writeMapFixture } from './map-fixture';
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
    await card.getByLabel('Deselect').click();
    await expect(card).toBeHidden();
  });
}

test('guest opens a shared map', async ({ context }) => {
  await MockRelay.install(context);
  const host = await context.newPage();
  await openFolder(host);
  await host.getByTestId('share-toggle').click();
  await host.getByTestId('share-start').click();
  await host.getByTestId('share-confirm-start').click();
  const link = await host.getByLabel('Share invite link').inputValue();

  const guest = await context.newPage();
  await guest.goto(gotoPath('/maps/') + new URL(link).hash);
  await guest.locator('[data-map=hill]').click();
  await expect(guest.locator('[data-settled]')).toBeVisible({ timeout: 15000 });
  await expect(guest.locator('footer')).toContainText('2 buildings');
  expect(guest.url()).toContain('share=');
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

test('reports a broken map', async ({ page }) => {
  truncateSync(`${folder}/maps/hill/hill.t2bk`, 200);
  await openFolder(page);
  await page.locator('[data-map=hill]').click();
  await expect(page.locator('main[data-state=error]')).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('t2bk');
});
