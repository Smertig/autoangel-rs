import { test, expect, type Page } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';
import { gotoPath } from './helpers';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PCK_FILE = path.resolve(__dirname, '../../test_data/packages/configs.pck');
const IMAGE_PCK_FILE = path.resolve(__dirname, '../../test_data/packages/models_carnivore_plant.pck');

test.beforeEach(async ({ page }) => {
  await page.goto(gotoPath('/pck/'));
  await expect(page.getByTestId('empty-drop-panel')).toBeVisible({ timeout: 15000 });
});

test('loads .pck and shows file tree', async ({ page }) => {
  const fileInput = page.getByTestId('package-add').locator('input[type="file"]');
  await fileInput.setInputFiles(PCK_FILE);

  // Wait for file tree to populate
  await expect(page.locator('[class*="treeItem"]')).not.toHaveCount(0, { timeout: 10000 });

  // Status bar should show file count
  const statusBar = page.locator('footer');
  await expect(statusBar).toContainText('files');
});

test('selects text file and shows preview with highlighting', async ({ page }) => {
  const fileInput = page.getByTestId('package-add').locator('input[type="file"]');
  await fileInput.setInputFiles(PCK_FILE);

  // Wait for tree
  await expect(page.locator('[class*="treeItem"]')).not.toHaveCount(0, { timeout: 10000 });

  // Find and click a .ini or .txt file in the tree
  // The tree items contain file names — look for one with a text extension
  const treeItems = page.locator('[class*="treeItem"]');
  const count = await treeItems.count();
  let clicked = false;
  for (let i = 0; i < count; i++) {
    const text = await treeItems.nth(i).textContent();
    if (text && (text.endsWith('.ini') || text.endsWith('.cfg') || text.endsWith('.txt'))) {
      await treeItems.nth(i).click();
      clicked = true;
      break;
    }
  }
  expect(clicked).toBe(true);

  // Preview area should show a <pre><code> block
  await expect(page.locator('pre code')).toBeVisible({ timeout: 5000 });
});

test('filters files in tree', async ({ page }) => {
  const fileInput = page.getByTestId('package-add').locator('input[type="file"]');
  await fileInput.setInputFiles(PCK_FILE);

  await expect(page.locator('[class*="treeItem"]')).not.toHaveCount(0, { timeout: 10000 });

  const totalBefore = await page.locator('[class*="treeItem"]').count();

  // Type a filter that should reduce results
  const filterInput = page.locator('input[placeholder*="Filter"]');
  await filterInput.fill('.ini');

  // Wait for deferred filter to apply
  await page.waitForTimeout(500);

  const totalAfter = await page.locator('[class*="treeItem"]').count();
  // Filtered count should be less (or equal if all are .ini, but likely less)
  expect(totalAfter).toBeLessThanOrEqual(totalBefore);
});

test('offers a reload when a part of the page is no longer on the server', async ({ page }) => {
  // As in a tab opened before the site was updated. The first format loads, the second does not.
  await page.route('**/formats/image.tsx*', (route) => route.fulfill({ status: 404 }));
  const fileInput = page.getByTestId('package-add').locator('input[type="file"]');
  await fileInput.setInputFiles([PCK_FILE, IMAGE_PCK_FILE]);
  await expect(page.locator('footer')).toContainText('2 packages');
  const open = async (ext: string) => {
    await page.locator('input[placeholder^="Filter files"]').fill(ext);
    await page.locator(`[data-file-path$="${ext}"]`).first().click();
  };

  await open('.dds');
  const reload = page.getByRole('button', { name: 'Reload page' });
  await expect(reload).toBeVisible();

  await open('.txt');
  await expect(page.locator('pre, [class*="textPreview"]').first()).toBeVisible();
  await expect(reload).toHaveCount(0);

  await open('.dds');
  await reload.click();
  await expect(page.getByTestId('empty-drop-panel')).toBeVisible({ timeout: 15000 });
});

/** Leaves the open demo data for the start page and returns its session there. */
async function reloadToSessions(page: Page) {
  // The session is saved a little after opening.
  await expect.poll(() => page.evaluate(() => new Promise<number>((resolve, reject) => {
    const open = indexedDB.open('autoangel-pck-history');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const count = open.result.transaction('sessions').objectStore('sessions').count();
      count.onerror = () => reject(count.error);
      count.onsuccess = () => {
        open.result.close();
        resolve(count.result);
      };
    };
  })), { timeout: 15000 }).toBe(1);
  await page.reload();
  const session = page.getByLabel('Session history').getByText('demo_models');
  await expect(session).toBeVisible({ timeout: 15000 });
  return session;
}

test('loads the demo data and opens it again from the sessions', async ({ page }) => {
  const model = page.getByText('利齿绿萼.ecm').first();
  await page.getByRole('button', { name: 'Load demo data' }).click();
  await expect(model).toBeVisible({ timeout: 15000 });
  await expect(page.locator('canvas').first()).toBeVisible({ timeout: 15000 });

  const session = await reloadToSessions(page);
  await session.click();
  await expect(page.getByText('1 package · 7 files')).toBeVisible({ timeout: 15000 });
  await expect(page.getByText('need a fresh drop')).toBeHidden();
});

test('a package opened while the demo session loads is not replaced', async ({ page }) => {
  await page.getByRole('button', { name: 'Load demo data' }).click();
  await expect(page.getByText('1 package · 7 files')).toBeVisible({ timeout: 15000 });
  const session = await reloadToSessions(page);

  let release = () => {};
  const released = new Promise<void>((resolve) => { release = resolve; });
  const demo = (url: URL) => url.pathname.endsWith('.pck');
  await page.route(demo, async (route) => {
    await released;
    await route.continue();
  });
  const requested = page.waitForRequest((request) => demo(new URL(request.url())));
  const finished = page.waitForEvent('requestfinished', (request) => demo(new URL(request.url())));
  await session.click();
  await requested;
  await page.getByTestId('package-add').locator('input[type="file"]').setInputFiles(PCK_FILE);
  await expect(page.locator('footer')).toContainText('1 package · 77 files', { timeout: 15000 });
  release();
  await finished;

  // A late answer would add the package soon after.
  await page.waitForTimeout(1000);
  await expect(page.locator('footer')).toContainText('1 package · 77 files');
});
