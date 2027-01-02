import path from 'path';
import { fileURLToPath } from 'url';
import { test, expect, type Page } from '@playwright/test';
import { callTool, FONT_CSS, SHOT, gotoPath } from './helpers';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixture = (name: string) => path.resolve(__dirname, 'fixtures', name);
/** ECM 66 and GFX 103; its two models share all files. */
const NEWER = fixture('newer_model.pck');
/** ECM 65 and GFX 95. */
const OLDER = [fixture('older_models.pck'), fixture('older_gfx.pck')];

const ECM = 'models/npc.ecm';
const GFX = 'gfx/particle_point.gfx';

async function openPackages(page: Page, files: string[]) {
  await page.getByTestId('package-add').locator('input[type="file"]').setInputFiles(files);
  await expect(page.locator('footer')).toContainText(files.length === 1 ? '1 package' : `${files.length} packages`);
}

async function openFile(page: Page, filePath: string) {
  await page.locator('input[placeholder^="Filter files"]').fill(filePath);
  await page.locator(`[data-file-path="${filePath}"]`).click();
}

const versionOf = async (page: Page, filePath: string) =>
  page.evaluate(async (p) => {
    const pck = window.__autoangelPck!;
    const { pkgId } = pck.getSlots().find((s) => s.fileList.includes(p))!;
    return new TextDecoder('latin1').decode(await pck.readFile(pkgId, p)).split(/\r?\n/)[0];
  }, filePath);

const steps = (page: Page) => page.getByLabel('Edit history').locator('li button');
const choice = (window: ReturnType<Page['getByTestId']>, format: string) =>
  window.locator('label').filter({ hasText: new RegExp(`^${format}`) }).locator('select');

/** The models differ between machines and move. */
const shot = (window: ReturnType<Page['getByTestId']>) => ({ ...SHOT, mask: [window.locator('canvas')] });

test.beforeEach(async ({ page }) => {
  await page.goto(gotoPath('/pck/'));
  await expect(page.getByTestId('empty-drop-panel')).toBeVisible({ timeout: 15000 });
});

test('a model is pasted in versions of the packages, and a corrected version is remembered', async ({ page }) => {
  await openPackages(page, [NEWER]);
  await openFile(page, ECM);
  await page.getByRole('button', { name: 'Copy model' }).click();
  await expect(page.getByTestId('copy-result')).toContainText('Copied');

  await page.reload();
  await page.addStyleTag({ content: FONT_CSS });
  await openPackages(page, OLDER);
  // Right away: the packages may be still loading.
  await page.getByRole('button', { name: /Edit/ }).click();
  const paste = page.getByRole('button', { name: 'Paste', exact: true });
  await paste.click();
  const window = page.getByTestId('apply-patch');
  const versions = window.getByRole('region', { name: 'Target versions' });
  await expect(window).toContainText('2 files use newer versions than we detected.');
  await expect(window).toContainText('Ready (');
  await expect(versions.locator('canvas')).toHaveCount(2);
  await expect(versions).toHaveScreenshot('paste-versions.png', shot(window));

  await expect(choice(window, 'ECM')).toHaveValue('65');
  await choice(window, 'GFX').selectOption('99');
  await expect(window.getByLabel('Files with no known data loss')).toContainText(GFX);
  await window.getByRole('button', { name: /^Paste \d+ files$/ }).click();
  await expect(steps(page)).toHaveCount(2);
  expect(await versionOf(page, ECM)).toBe('MOXTVersion: 65');
  expect(await versionOf(page, GFX)).toMatch(/: 99$/);

  await paste.click();
  await expect(choice(window, 'GFX').locator('option:checked')).toHaveText('99 (saved)');
  await expect(window).toContainText('The same file is already there (');
  await expect(window).not.toContainText('Ready (');
});

test('files of a model are converted in place, and undone', async ({ page }) => {
  await page.addStyleTag({ content: FONT_CSS });
  await openPackages(page, [NEWER]);
  await openFile(page, ECM);
  const open = page.getByRole('button', { name: 'Convert model' });
  const window = page.getByTestId('convert-model');

  await open.click();
  await expect(window).toContainText('Choose an older version to preview the changes.');
  await expect(window.locator('canvas')).toHaveCount(1);
  await expect(window).toHaveScreenshot('convert-start.png', shot(window));
  await choice(window, 'GFX').selectOption('95');
  await expect(window.locator('canvas')).toHaveCount(2);
  await expect(window).toHaveScreenshot('convert-preview.png', shot(window));
  await window.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('button', { name: 'enable' }).click();
  await page.getByRole('button', { name: /Edit/ }).click();
  await open.click();
  await choice(window, 'GFX').selectOption('95');
  await expect(window).toContainText('Used by 1 other model');
  await expect(window).toHaveScreenshot('convert-edit.png', shot(window));
  await window.getByRole('button', { name: 'Convert 1 file' }).click();
  await expect(window).toBeHidden();
  await expect(steps(page).first()).toContainText('Converted 1 file for npc.ecm');
  expect(await versionOf(page, GFX)).toMatch(/: 95$/);

  await steps(page).last().click();
  await expect.poll(() => versionOf(page, GFX)).toMatch(/: 103$/);
});

test('agent moves a model to other packages and converts it', async ({ page }) => {
  await page.route('**/webmcp-local-relay@*/**', (route) => route.fulfill({
    body: '<html><head></head></html>', contentType: 'text/html', headers: { 'Access-Control-Allow-Origin': '*' },
  }));
  const allowAgent = async () => {
    await page.getByRole('button', { name: 'Agent', exact: true }).click();
    await page.getByRole('button', { name: 'Allow access' }).click();
    await expect(page.locator('iframe[title="Agent relay"]')).toHaveCount(1);
  };
  await openPackages(page, [NEWER]);
  await allowAgent();
  const { files: [{ pkgId }] } = await callTool(page, 'find_files', { query: ECM });
  expect(await callTool(page, 'copy_model', { pkgId, path: ECM })).toMatchObject({ copied: ECM, unparsed: [] });

  await page.reload();
  await openPackages(page, OLDER);
  await allowAgent();
  const preview = await callTool(page, 'paste_model', { preview: true });
  expect(preview).toMatchObject({
    preview: 'Pasted npc.ecm',
    versions: { ecm: { newest: 66, detected: 65, pasted: 65 }, gfx: { newest: 103, detected: 95, pasted: 95 } },
    converted: 2, conflicts: [], impossible: [],
  });
  expect(await callTool(page, 'paste_model')).toMatchObject({ isError: true });
  expect(await callTool(page, 'list_changes')).toMatchObject({ editing: false, counts: { total: 0 } });

  await page.getByLabel('Let agents change files').check();
  const { model, files } = await callTool(page, 'paste_model', { versions: { gfx: 99 } });
  expect(files).toBe(preview.files);
  await expect(steps(page).first()).toContainText('Agent: Pasted npc.ecm');
  expect(await versionOf(page, GFX)).toMatch(/: 99$/);
  expect(await callTool(page, 'paste_model', { versions: { gfx: 99 } }))
    .toMatchObject({ isError: true, content: [{ text: expect.stringContaining('There is nothing to change') }] });

  expect(await callTool(page, 'convert_model', { ...model, versions: { gfx: 95 } }))
    .toMatchObject({ done: 'Converted 1 file for npc.ecm', converted: 1 });
  expect(await versionOf(page, GFX)).toMatch(/: 95$/);
  expect(await callTool(page, 'undo_change')).toEqual({ undone: 'Converted 1 file for npc.ecm' });
  await expect.poll(() => versionOf(page, GFX)).toMatch(/: 99$/);
});
