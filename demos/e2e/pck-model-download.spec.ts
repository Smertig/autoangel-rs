import { test, expect } from '@playwright/test';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { unzipSync } from 'fflate';
import { FONT_CSS, SHOT, gotoPath } from './helpers';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// The model fires container_v58.gfx, whose nested effect isn't in the fixture.
// Rebuild via: cd autoangel-py && uv run python ../demos/e2e/generate-fixtures.py
const BROKEN_PCK = path.resolve(__dirname, 'fixtures/broken_links.pck');
const FIXTURE_PCK = path.resolve(__dirname, 'fixtures/models/ecm_with_gfx_container_event.pck');

test('model download holds its effects and lists what is missing', async ({ page }) => {
  await page.goto(gotoPath('/pck/'));
  await page.getByTestId('package-add').locator('input[type="file"]').setInputFiles(FIXTURE_PCK);
  await page.locator('input[class*="filterInput"]').fill('.ecm');
  await page.locator('[class*="treeItem"]').filter({ hasText: /\.ecm$/ }).first().click();

  await page.getByRole('button', { name: /Download file/ }).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download model (ZIP)' }).click();
  const files = Object.keys(unzipSync(readFileSync(await (await downloading).path())));
  expect(files).toContain('gfx/container_v58.gfx');

  const panel = page.getByTestId('missing-files');
  await expect(panel).toContainText(`Downloaded ${files.length} files`);
  await panel.getByText('Not in the open archives').click();
  await expect(panel.getByText('← gfx/container_v58.gfx').first()).toBeVisible();

  // Another download doesn't close it.
  await page.getByRole('button', { name: /Download file/ }).click();
  const another = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download file', exact: false }).last().click();
  await another;
  await expect(panel).toBeVisible();

  await panel.getByRole('button', { name: 'Dismiss' }).click();
  await expect(panel).toBeHidden();
});

test('missing files are grouped by what to do about them', async ({ page }) => {
  await page.goto(gotoPath('/pck/'));
  await page.addStyleTag({ content: FONT_CSS });
  await page.getByTestId('package-add').locator('input[type="file"]').setInputFiles(BROKEN_PCK);
  await page.locator('input[class*="filterInput"]').fill('doll.ecm');
  await page.locator('[class*="treeItem"]').filter({ hasText: 'doll.ecm' }).click();
  await page.getByRole('button', { name: /Download file/ }).click();
  await page.getByRole('button', { name: 'Download model (PCK)' }).click();

  const panel = page.getByTestId('missing-files');
  await expect(panel).toHaveScreenshot('missing-files.png', SHOT);
  for (const group of ['sfx.pck is not open', 'Not in the open archives', 'Could not be read']) {
    await panel.getByText(group).click();
  }
  await panel.getByText('← 2 files').first().click();
  await expect(panel).toHaveScreenshot('missing-files-open.png', SHOT);
});
