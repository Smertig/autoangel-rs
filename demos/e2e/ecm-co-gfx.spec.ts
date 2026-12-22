import { test, expect, type Page } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';
import { gotoPath } from './helpers';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Fixtures: NPC PCK with its ECM rewritten to carry one persistent CoGfx
// (grid_decal_3d.gfx bound to the Bip01 Head bone); the `_static` variant
// also drops the tcks_ track set, so the model has no clips at all.
// Rebuild via: cd autoangel-py && uv run python ../demos/e2e/generate-fixtures.py
const FIXTURES = path.resolve(__dirname, 'fixtures/models');

async function openEcm(page: Page, fixture: string): Promise<void> {
  await page.goto(gotoPath('/pck/'));
  await expect(page.getByTestId('empty-drop-panel')).toBeVisible({ timeout: 15000 });
  await page.getByTestId('package-add').locator('input[type="file"]')
    .setInputFiles(path.join(FIXTURES, fixture));
  await expect(page.locator('[class*="treeItem"]')).not.toHaveCount(0, { timeout: 10000 });
  await page.locator('input[class*="filterInput"]').fill('.ecm');
  await page.locator('[class*="treeItem"]').filter({ hasText: /\.ecm$/ }).first().click();
  await expect(page.locator('[class*="modelContainer"] canvas')).toBeVisible({ timeout: 30000 });
}

const coGfxFired = (page: Page) =>
  page.evaluate(() => (window as any).__coGfxEventsFired?.() ?? 0);
const coGfxAttachPoints = (page: Page) =>
  page.evaluate(() => (window as any).__coGfxAttachPoints?.() ?? []);

/** A live (non-noop) runtime hangs off the head bone, which is in the scene. */
async function expectAttachedToHead(page: Page): Promise<void> {
  await expect.poll(() => coGfxAttachPoints(page), { timeout: 10000 })
    .toContain('Bip01 Head');
}

test('CoGfx spawns on a static ECM without clips', async ({ page }) => {
  test.setTimeout(60000);
  await openEcm(page, 'ecm_with_co_gfx_static.pck');
  await expect.poll(() => coGfxFired(page), { timeout: 10000 }).toBe(1);
  await expectAttachedToHead(page);
  await expect(page.locator('[class*="transportBar"]')).toHaveCount(0);
});

test('CoGfx spawns once and survives clip switches', async ({ page }) => {
  test.setTimeout(60000);
  await openEcm(page, 'ecm_with_co_gfx.pck');
  await expect.poll(() => coGfxFired(page), { timeout: 10000 }).toBe(1);
  await expectAttachedToHead(page);

  const animPanel = page.locator('[class*="animListPanel"]');
  await expect(animPanel).toBeVisible({ timeout: 10000 });
  await animPanel.locator('[class*="animListItem"]').filter({ hasText: '跪下' }).first().click();
  await animPanel.locator('[class*="animListItem"]').filter({ hasText: '站立' }).first().click();
  // Clip events have their own scheduler; the CoGfx one is neither rebuilt
  // nor re-fired by clip changes.
  expect(await coGfxFired(page)).toBe(1);
  await expectAttachedToHead(page);
});
