import { test, expect, Page } from '@playwright/test';
import { execFileSync } from 'child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { gotoPath } from './helpers';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LEFT_PCK = path.resolve(__dirname, 'fixtures/left.pck');
const RIGHT_PCK = path.resolve(__dirname, 'fixtures/right.pck');

test.beforeEach(async ({ page }) => {
  await page.goto(gotoPath('/pck-diff/'));
  // Wait for WASM — the diff page shows "Compare" button in the chooser panel
  await page.waitForFunction(() => {
    const el = document.getElementById('app');
    return el?.textContent?.includes('Compare');
  }, { timeout: 15000 });
});

async function loadAndCompare(page: Page) {
  const leftInput = page.locator('input[type="file"]').first();
  await leftInput.setInputFiles(LEFT_PCK);
  const rightInput = page.locator('input[type="file"]').nth(1);
  await rightInput.setInputFiles(RIGHT_PCK);
  const compareBtn = page.locator('button:has-text("Compare")');
  await expect(compareBtn).toBeEnabled({ timeout: 10000 });
  await compareBtn.click();
  await expect(page.locator('[data-path]')).not.toHaveCount(0, { timeout: 15000 });
}

test('loads two packages, compares, shows correct diff counts', async ({ page }) => {
  await loadAndCompare(page);

  const summaryStats = page.locator('[class*="summaryStats"]');
  await expect(summaryStats).toContainText('added');
  await expect(summaryStats).toContainText('deleted');
  await expect(summaryStats).toContainText('modified');

  const treeItems = page.locator('[data-path]');
  const count = await treeItems.count();
  expect(count).toBeGreaterThanOrEqual(7);
});

test('compares all files without opening them', async ({ page }) => {
  await loadAndCompare(page);
  const stats = page.locator('[class*="summaryStats"]');
  await expect(stats).toContainText('3 modified');
  await expect(stats).toContainText('2 unchanged');
  await expect(stats).not.toContainText('pending');
});

test('selects modified text file and shows diff', async ({ page }) => {
  await loadAndCompare(page);

  const gameIni = page.locator('[data-path*="game.ini"]');
  await expect(gameIni).toBeVisible({ timeout: 10000 });
  await gameIni.click();

  await expect(page.locator('[class*="diffLine"], [class*="diff-line"]')).not.toHaveCount(0, { timeout: 5000 });
});

test('selects modified image file and shows image diff', async ({ page }) => {
  await loadAndCompare(page);

  const iconPng = page.locator('[data-path*="icon.png"]');
  await expect(iconPng).toBeVisible({ timeout: 10000 });
  await iconPng.click();

  // Should show image comparison UI (side-by-side tabs, images)
  await expect(page.locator('img, canvas')).not.toHaveCount(0, { timeout: 5000 });
});

test('selects added image file and shows single preview', async ({ page }) => {
  await loadAndCompare(page);

  const addedPng = page.locator('[data-path*="added.png"]');
  await expect(addedPng).toBeVisible({ timeout: 10000 });
  await addedPng.click();

  // Should show a diff banner for "new file" and an image preview
  await expect(page.locator('[class*="diffBanner"]')).toBeVisible({ timeout: 5000 });
  await expect(page.locator('img, canvas')).not.toHaveCount(0, { timeout: 5000 });
});

test('navigates between text and image diffs without error', async ({ page }) => {
  await loadAndCompare(page);

  // Click text file first
  await page.locator('[data-path*="game.ini"]').click();
  await expect(page.locator('[class*="diffLine"], [class*="diff-line"]')).not.toHaveCount(0, { timeout: 5000 });

  // Switch to image file
  await page.locator('[data-path*="icon.png"]').click();
  await expect(page.locator('img, canvas')).not.toHaveCount(0, { timeout: 5000 });

  // Switch back to text
  await page.locator('[data-path*="game.ini"]').click();
  await expect(page.locator('[class*="diffLine"], [class*="diff-line"]')).not.toHaveCount(0, { timeout: 5000 });
});

test('downloads patches in both directions, which git applies', async ({ page }) => {
  await loadAndCompare(page);
  const menuButton = page.getByRole('button', { name: /Download .diff/ });
  const download = async (item: string) => {
    await expect(menuButton).toBeEnabled({ timeout: 10000 });
    await menuButton.click();
    const event = page.waitForEvent('download');
    await page.getByTestId('patch-menu').getByRole('button', { name: item }).click();
    const file = await event;
    return { name: file.suggestedFilename(), path: await file.path() };
  };
  const dir = mkdtempSync(path.join(tmpdir(), 'pck-diff-'));

  // Escape closes the menu and not the comparison.
  await expect(menuButton).toBeEnabled({ timeout: 10000 });
  await menuButton.click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('patch-menu')).toBeHidden();
  await expect(menuButton).toBeVisible();

  // Filters are only for the view.
  await page.getByRole('button', { name: /added$/ }).click();
  const forward = await download('left.pck → right.pck');
  const back = await download('right.pck → left.pck');
  expect([forward.name, back.name]).toEqual(['left-to-right.diff', 'right-to-left.diff']);

  const left: Record<string, string> = {
    'game.ini': '[Settings]\nfps=60\nresolution=1920x1080',
    'removed.ini': '[Old]\nthis=will be removed',
    'binary.dat': String.fromCharCode(...Array(16).keys()),
  };
  const text = readFileSync(forward.path, 'utf8');
  expect(text).toContain('left.pck → right.pck');
  expect(text.match(/^diff --git /gm)).toHaveLength(7);
  for (const name of ['unchanged.txt', 'server.ini']) expect(text).not.toContain(name);
  mkdirSync(path.join(dir, 'configs'));
  for (const [name, content] of Object.entries(left)) {
    writeFileSync(path.join(dir, 'configs', name), content, 'latin1');
  }
  const include = Object.keys(left).concat('added.ini').map((name) => `--include=configs/${name}`);
  const apply = (patch: string) => execFileSync('git', ['apply', ...include, patch], {
    cwd: dir, env: { ...process.env, GIT_CEILING_DIRECTORIES: path.dirname(dir) },
  });
  const read = (name: string) => readFileSync(path.join(dir, 'configs', name), 'latin1');
  apply(forward.path);
  expect(read('game.ini')).toBe('[Settings]\nfps=120\nresolution=2560x1440\nvsync=true');
  expect(read('added.ini')).toBe('[New]\nthis=was added');
  apply(back.path);
  for (const [name, content] of Object.entries(left)) expect(read(name)).toBe(content);

  // After a swap the same patch is for the other direction.
  await page.getByRole('button', { name: /Swap/ }).click();
  const swapped = await download('Left → right');
  expect(swapped.name).toBe('right-to-left.diff');
  expect(readFileSync(swapped.path)).toEqual(readFileSync(back.path));
});

test('compares two versions of the demo data', async ({ page }) => {
  await page.getByRole('button', { name: 'Load demo data' }).click();

  const stats = page.locator('[class*="summaryStats"]');
  await expect(stats).toContainText('1 added', { timeout: 15000 });
  await expect(stats).toContainText('1 deleted');
  await expect(stats).toContainText('2 modified');
  await expect(stats).toContainText('4 unchanged');
  await expect(stats).not.toContainText('pending');
  // The changed model is open, with the other files of its side.
  await expect(page.getByText('Animations (16)')).toHaveCount(2, { timeout: 15000 });
});

test('keeps the selected file after a swap and shows it in the other direction', async ({ page }) => {
  await loadAndCompare(page);
  const swap = page.getByRole('button', { name: 'Swap' });
  const removed = page.locator('[class*="diffLine_removed"]');
  const stats = page.locator('[class*="summaryStats"]');
  await expect(stats).not.toContainText('pending');

  await page.locator('[data-path*="game.ini"]').click();
  await expect(removed.filter({ hasText: 'fps=60' })).toBeVisible();
  await swap.click();
  await expect(removed.filter({ hasText: 'fps=120' })).toBeVisible();

  await page.locator('[data-path*="added.ini"]').click();
  await expect(page.getByText('Removed file (not in right package)')).toBeVisible();
  await swap.click();
  await expect(page.getByText('New file (not in left package)')).toBeVisible();
  await expect(page.getByText('this=was added')).toBeVisible();
});

test('reads the right sides when packages are opened after a swap', async ({ page }) => {
  const loadDemo = page.getByRole('button', { name: 'Load demo data' });
  await loadDemo.click();
  await page.getByRole('button', { name: 'Swap' }).click({ timeout: 15000 });
  await page.getByRole('button', { name: 'New Compare' }).click();
  await loadDemo.click();
  await page.locator('[data-path$="changes.txt"]').click({ timeout: 15000 });
  await expect(page.getByText('The flower is yellow now.')).toBeVisible({ timeout: 15000 });
});
