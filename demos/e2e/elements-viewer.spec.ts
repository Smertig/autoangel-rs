import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';
import { gotoPath } from './helpers';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.resolve(__dirname, '../../test_data/elements/elements_v102.data');

test.beforeEach(async ({ page }) => {
  await page.goto(gotoPath('/elements/'));
  await page.waitForFunction(() => {
    const el = document.getElementById('app');
    return el?.textContent?.includes('Ready');
  }, { timeout: 15000 });
});

test('loads elements.data and shows lists', async ({ page }) => {
  const fileInput = page.locator('input[type="file"]');
  await fileInput.setInputFiles(DATA_FILE);

  // Wait for lists to appear
  await expect(page.locator('[class*="listItem"]')).not.toHaveCount(0, { timeout: 15000 });

  // Status bar should show list and entry counts
  const statusBar = page.locator('footer');
  await expect(statusBar).toContainText('lists');
  await expect(statusBar).toContainText('entries');
});

test('selects list and entry, shows detail fields', async ({ page }) => {
  const fileInput = page.locator('input[type="file"]');
  await fileInput.setInputFiles(DATA_FILE);

  // Wait for lists
  await expect(page.locator('[class*="listItem"]')).not.toHaveCount(0, { timeout: 15000 });

  // Click first list
  await page.locator('[class*="listItem"]').first().click();

  // Entries should populate
  await expect(page.locator('[class*="entryItem"]')).not.toHaveCount(0, { timeout: 5000 });

  // First entry should be auto-selected; detail table should have rows
  await expect(page.locator('table tr')).not.toHaveCount(0, { timeout: 5000 });

  // Detail should have field names and values
  const firstFieldName = page.locator('[class*="fieldName"]').first();
  await expect(firstFieldName).toBeVisible();
});

test('loads the demo data without any file', async ({ page }) => {
  await page.getByRole('button', { name: 'Load demo data' }).click();

  await expect(page.locator('footer')).toContainText('v60', { timeout: 15000 });
  await expect(page.locator('[class*="listItem"]')).not.toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Load demo data' })).toBeHidden();
});

test('a file opened while the demo data loads stays open', async ({ page }) => {
  let release = () => {};
  const released = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/elements_v60-PWI.*\.data/, async (route) => {
    await released;
    await route.continue().catch(() => {});
  });
  const requested = page.waitForRequest(/elements_v60-PWI.*\.data/);
  const aborted = page.waitForEvent('requestfailed');
  await page.getByRole('button', { name: 'Load demo data' }).click();
  await requested;
  await page.locator('input[type="file"]').setInputFiles(DATA_FILE);
  await aborted;
  release();

  await expect(page.locator('footer')).toContainText('v102', { timeout: 15000 });
  await expect(page.getByText('Could not load demo data')).toBeHidden();
});

test('loading the demo data can be retried after a failure', async ({ page }) => {
  await page.route(/elements_v60-PWI.*\.data/, (route) => route.fulfill({ status: 503 }), { times: 1 });
  await page.getByRole('button', { name: 'Load demo data' }).click();
  await expect(page.getByText('Could not load demo data: HTTP 503')).toBeVisible();

  await page.getByRole('button', { name: 'Load demo data' }).click();
  await expect(page.locator('footer')).toContainText('v60', { timeout: 15000 });
  await expect(page.getByText('Could not load demo data')).toBeHidden();
});
