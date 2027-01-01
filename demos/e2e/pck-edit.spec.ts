import { execFileSync } from 'child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { test, expect, type Page } from '@playwright/test';
import { FONT_CSS, SHOT, gotoPath } from './helpers';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PACKAGES = path.resolve(__dirname, '../../test_data/packages');
const CONFIGS = path.join(PACKAGES, 'configs.pck');
const PLANT = path.join(PACKAGES, 'models_carnivore_plant.pck');

const TEXT = 'configs/actions_npc.txt';
const DELETED = 'configs/angelica.cfg';
const ADDED = 'configs/new/added.txt';

async function openPackages(page: Page, files: string[]) {
  await page.getByTestId('package-add').locator('input[type="file"]').setInputFiles(files);
  await expect(page.locator('footer')).toContainText(files.length === 1 ? '1 package' : `${files.length} packages`);
}

async function openFile(page: Page, filePath: string) {
  await page.locator('input[placeholder^="Filter files"]').fill(filePath);
  await page.locator(`[data-file-path="${filePath}"]`).click();
}

const row = (page: Page, filePath: string) => page.locator(`[data-file-path="${filePath}"]`);
const steps = (page: Page) => page.getByLabel('Edit history').locator('li button');
const currentStep = (page: Page) => page.locator('[aria-current="step"]');

const readFile = async (page: Page, filePath: string): Promise<Buffer> =>
  Buffer.from(await page.evaluate(async (p) => {
    const pck = window.__autoangelPck!;
    const { pkgId } = pck.getSlots().find((s) => s.fileList.includes(p))!;
    return [...await pck.readFile(pkgId, p)];
  }, filePath));

const pick = (page: Page, input: 'add' | 'replace', name: string, content: string) =>
  page.getByTestId(`${input}-input`).setInputFiles({
    name, mimeType: 'application/octet-stream', buffer: Buffer.from(content),
  });

async function addFile(page: Page, filePath: string, content: string) {
  await pick(page, 'add', path.posix.basename(filePath), content);
  await page.getByLabel('Add as').fill(filePath);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto(gotoPath('/pck/'));
  await expect(page.getByTestId('empty-drop-panel')).toBeVisible({ timeout: 15000 });
});

test('edits are kept after a reload and make a patch that git applies', async ({ page }) => {
  await openPackages(page, [CONFIGS]);
  const dir = mkdtempSync(path.join(tmpdir(), 'pck-edit-'));
  mkdirSync(path.join(dir, 'configs'));
  for (const p of [TEXT, DELETED]) writeFileSync(path.join(dir, p), await readFile(page, p));

  await openFile(page, TEXT);
  await expect(page.getByTestId('file-edit-actions')).toBeHidden();
  await page.getByRole('button', { name: /Edit/ }).click();
  await pick(page, 'replace', 'other name.txt', 'replaced text\r\n');
  await expect(page.locator('pre code')).toContainText('replaced text');
  await expect(row(page, TEXT)).toContainText('M');

  await addFile(page, ADDED, 'added text\n');
  await expect(page.locator('pre code')).toContainText('added text');

  await openFile(page, DELETED);
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('This file is deleted')).toBeVisible();
  await expect(steps(page)).toHaveText([
    /^Deleted angelica.cfg/, /^Added added.txt/, /^Replaced actions_npc.txt/, /^Original archives/,
  ]);

  // Wait for the debounced write of the session, which the history on the start page shows.
  await page.waitForTimeout(700);
  await page.reload();
  await expect(page.getByTestId('session-card')).toContainText('3 changes');

  // The originals are shown until editing is started again.
  await openPackages(page, [CONFIGS]);
  expect(await readFile(page, TEXT)).toEqual(readFileSync(path.join(dir, TEXT)));
  await page.getByRole('button', { name: /Edit · 3 changes/ }).click();
  await expect(page.getByLabel('Edit history')).toContainText('3 files changed');
  expect((await readFile(page, TEXT)).toString()).toBe('replaced text\r\n');

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download .diff/ }).click();
  const patch = path.join(dir, 'changes.diff');
  expect((await download).suggestedFilename()).toBe('configs.diff');
  await (await download).saveAs(patch);
  expect(readFileSync(patch, 'utf8')).toContain('- Replaced actions_npc.txt');
  execFileSync('git', ['apply', '--whitespace=nowarn', patch], {
    cwd: dir, env: { ...process.env, GIT_CEILING_DIRECTORIES: path.dirname(dir) },
  });
  expect(readdirSync(path.join(dir, 'configs')).sort()).toEqual(['actions_npc.txt', 'new']);
  expect(readFileSync(path.join(dir, TEXT), 'utf8')).toBe('replaced text\r\n');
  expect(readFileSync(path.join(dir, ADDED), 'utf8')).toBe('added text\n');
});

test('steps are undone, redone and replaced', async ({ page }) => {
  await openPackages(page, [CONFIGS]);
  const original = await readFile(page, TEXT);
  await openFile(page, TEXT);
  await page.getByRole('button', { name: /Edit/ }).click();
  await pick(page, 'replace', 'a.txt', 'first');
  await expect(page.locator('pre code')).toHaveText('first');
  await pick(page, 'replace', 'a.txt', 'second');
  await expect(page.locator('pre code')).toHaveText('second');

  await page.getByRole('button', { name: /Undo/ }).click();
  await expect(page.locator('pre code')).toHaveText('first');
  await page.getByRole('button', { name: /Redo/ }).click();
  await expect(page.locator('pre code')).toHaveText('second');

  await steps(page).last().click();
  await expect(currentStep(page)).toContainText('Original archives');
  expect(await readFile(page, TEXT)).toEqual(original);

  // An added file closes when its step is undone.
  await addFile(page, ADDED, 'added');
  await expect(steps(page)).toHaveText([/^Added added.txt/, /^Original archives/]);
  await expect(page.locator('pre code')).toHaveText('added');
  await page.getByRole('button', { name: /Undo/ }).click();
  await expect(page.getByText('Select a file to preview')).toBeVisible();
});

test('a file is reverted alone, and wrong replacements and paths are refused', async ({ page }) => {
  await openPackages(page, [CONFIGS]);
  await openFile(page, TEXT);
  await page.getByRole('button', { name: /Edit/ }).click();
  await pick(page, 'replace', 'a.dds', 'x');
  await expect(page.getByText('can only be replaced with a .txt')).toBeVisible();
  await expect(steps(page)).toHaveCount(1);

  await pick(page, 'add', 'b.txt', 'x');
  await expect(page.getByLabel('Add as')).toHaveValue('configs/b.txt');
  await page.getByLabel('Add as').fill('models/b.txt');
  await expect(page.getByText('must start with configs/')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Cancel' }).click();

  await pick(page, 'replace', 'a.txt', 'changed');
  await page.getByRole('button', { name: 'Revert to original' }).click();
  await expect(steps(page).first()).toContainText('Reverted actions_npc.txt');
  await expect(page.getByLabel('Edit history')).toContainText('0 files changed');
});

test('opening one more package continues the same edits', async ({ page }) => {
  await openPackages(page, [CONFIGS]);
  await openFile(page, TEXT);
  await page.getByRole('button', { name: /Edit/ }).click();
  await pick(page, 'replace', 'a.txt', 'changed');
  await expect(steps(page)).toHaveCount(2);

  await page.getByTestId('package-add').locator('input[type="file"]').setInputFiles(PLANT);
  await expect(page.locator('footer')).toContainText('2 packages');
  await expect(steps(page)).toHaveCount(2);
  expect((await readFile(page, TEXT)).toString()).toBe('changed');
});

test('references follow the edits', async ({ page }) => {
  await openPackages(page, [PLANT]);
  await page.waitForTimeout(700);
  await page.getByRole('button', { name: 'enable' }).click();
  const all = await page.evaluate(() => window.__autoangelPck!.findFiles(''));
  const ecm = all.find((f) => f.path.endsWith('.ecm'))!.path;
  const smd = all.find((f) => f.path.endsWith('.smd'))!.path;
  const smdName = path.posix.basename(smd);

  await openFile(page, smd);
  await page.getByRole('button', { name: /Edit/ }).click();
  await page.getByRole('tab', { name: 'References' }).click();
  const referrer = page.locator('button', { hasText: path.posix.basename(ecm) });
  await expect(referrer).toBeVisible({ timeout: 30000 });

  const messages: string[] = [];
  page.on('dialog', (d) => { messages.push(d.message()); void d.accept(); });
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('This file is deleted')).toBeVisible();
  expect(messages).toEqual([`1 file refers to ${smdName}. Delete it anyway?`]);

  // A model without references refers to nothing any more.
  await openFile(page, ecm);
  await pick(page, 'replace', 'a.ecm', 'MOXTVersion: 20\r\nSkinModelPath: \r\n');
  await openFile(page, smd);
  await page.getByRole('button', { name: 'Revert to original' }).click();
  await expect(referrer).toBeHidden();
});

test('looks of the actions and the history', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-01T10:00:00'));
  // A fixed width: the button beside the actions has a system font's arrow, of unknown width.
  await page.addStyleTag({
    content: `${FONT_CSS} [data-testid="file-edit-actions"] { flex: none; width: 500px; }`,
  });
  await openPackages(page, [CONFIGS]);
  await openFile(page, TEXT);
  await page.getByRole('button', { name: /Edit/ }).click();
  const actions = page.getByTestId('file-edit-actions');
  await pick(page, 'replace', 'a.txt', 'changed');
  await expect(actions).toContainText('Modified');
  await pick(page, 'add', 'b.txt', 'x');
  await page.getByLabel('Add as').fill('models/b.txt');
  await expect(actions).toHaveScreenshot('actions-adding.png', SHOT);
  await page.getByLabel('Add as').fill(ADDED);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(actions).toContainText('Added');
  await expect(actions).toHaveScreenshot('actions-added.png', SHOT);

  await openFile(page, DELETED);
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('This file is deleted')).toBeVisible();
  await expect(actions).toHaveScreenshot('actions-deleted.png', SHOT);

  const history = page.getByLabel('Edit history');
  await page.mouse.move(0, 0);
  await expect(history).toHaveScreenshot('history.png', SHOT);
  await steps(page).nth(1).click();
  await page.mouse.move(0, 0);
  await expect(currentStep(page)).toContainText('Added');
  await expect(history).toHaveScreenshot('history-undone.png', SHOT);
});
