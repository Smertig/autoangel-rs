import { execFileSync } from 'child_process';
import { appendFileSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { test, expect, type Page } from '@playwright/test';
import { FONT_CSS, SHOT, gotoPath } from './helpers';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PACKAGES = path.resolve(__dirname, '../../test_data/packages');
const CONFIGS = path.join(PACKAGES, 'configs.pck');
const PLANT = path.join(PACKAGES, 'models_carnivore_plant.pck');

const BROKEN = path.resolve(__dirname, 'fixtures/broken_links.pck');
const MODEL = path.resolve(__dirname, 'fixtures/models/ecm_with_gfx_container_event.pck');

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
  await page.getByRole('button', { name: /Edited · 3/ }).click();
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

test('a patch is applied as one step, after a choice for files that differ', async ({ page }) => {
  await page.addStyleTag({ content: FONT_CSS });
  const input = page.getByTestId('patch-input');
  const window = page.getByTestId('apply-patch');
  const makeEdits = async (text: string, added: string) => {
    await openFile(page, TEXT);
    await pick(page, 'replace', 'a.txt', text);
    await expect(page.locator('pre code')).toContainText(text);
    await addFile(page, ADDED, added);
    await expect(page.locator('pre code')).toContainText(added);
  };

  await openPackages(page, [CONFIGS]);
  await page.getByRole('button', { name: /Edit/ }).click();
  await makeEdits('patched', 'from the patch');
  await openFile(page, DELETED);
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(steps(page)).toHaveCount(4);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download .diff/ }).click();
  const patch = path.join(mkdtempSync(path.join(tmpdir(), 'pck-edit-')), 'changes.diff');
  await (await download).saveAs(patch);

  // To the original archive.
  await steps(page).last().click();
  await expect(currentStep(page)).toContainText('Original archives');
  await input.setInputFiles(patch);
  await expect(window).toContainText('- Replaced actions_npc.txt');
  await expect(window).toContainText('1 added · 1 changed · 1 deleted');
  await page.getByRole('button', { name: 'Apply to 3 files' }).click();
  await expect(window).toBeHidden();
  await expect(steps(page)).toHaveText([/^Applied changes.diff/, /^Original archives/]);
  await expect(page.getByLabel('Edit history')).toContainText('3 files changed');
  expect((await readFile(page, TEXT)).toString()).toBe('patched');
  expect((await readFile(page, ADDED)).toString()).toBe('from the patch');

  // To files edited in another way.
  await steps(page).last().click();
  await makeEdits('mine', 'my file');
  await input.setInputFiles(patch);
  await expect(window.getByRole('listitem')).toContainText([ADDED, TEXT, DELETED]);
  await expect(window).toHaveScreenshot('apply-patch.png', SHOT);
  await expect(window).toContainText('1 deleted · 2 skipped');
  await window.getByLabel(`Replace the existing file: ${ADDED}`).check();
  await expect(window).toContainText('1 changed · 1 deleted · 1 skipped');
  await page.getByRole('button', { name: 'Apply to 2 files' }).click();
  await expect(steps(page).first()).toContainText('Applied changes.diff · 1 skipped');
  expect((await readFile(page, TEXT)).toString()).toBe('mine');
  expect((await readFile(page, ADDED)).toString()).toBe('from the patch');

  // Not a patch.
  await input.setInputFiles({ name: 'a.diff', mimeType: 'text/plain', buffer: Buffer.from('text') });
  await expect(window).toContainText('There are no changes of files in it.');
  await page.keyboard.press('Escape');
  await expect(window).toBeHidden();
});

test('a patch is applied to the chosen one of similar packages', async ({ page }) => {
  const copy = path.join(mkdtempSync(path.join(tmpdir(), 'pck-edit-')), 'configs_old.pck');
  copyFileSync(CONFIGS, copy);
  await openPackages(page, [CONFIGS, copy]);
  await page.getByRole('button', { name: /Edit/ }).click();
  const patch = ['configs/new.txt', TEXT].map((p) => [
    `diff --git a/${p} b/${p}`,
    'new file mode 100644',
    'index 0000000000000000000000000000000000000000..3e757656cf36eca53338e520d134963a44f793f8',
    '--- /dev/null',
    `+++ b/${p}`,
    '@@ -0,0 +1 @@',
    '+new',
    '',
  ].join('\n')).join('');
  await page.getByTestId('patch-input').setInputFiles({
    name: 'a.diff', mimeType: 'text/plain', buffer: Buffer.from(patch),
  });
  await expect(page.getByRole('button', { name: 'Apply to 0 files' })).toBeDisabled();
  const target = page.getByLabel('Apply configs/ to');
  await target.selectOption('configs.pck');
  const replace = page.getByLabel(`Replace the existing file: ${TEXT}`);
  await replace.check();
  await expect(page.getByRole('button', { name: 'Apply to 2 files' })).toBeEnabled();
  // Consent to replace a file is for one package only.
  await target.selectOption('configs_old.pck');
  await expect(replace).not.toBeChecked();
  await page.getByRole('button', { name: 'Apply to 1 file' }).click();
  await expect(steps(page)).toHaveCount(2);
  const owners = await page.evaluate(() => window.__autoangelPck!.getSlots()
    .filter((s) => s.fileList.includes('configs/new.txt')).map((s) => s.stem));
  expect(owners).toEqual(['configs_old']);
});

test('a model is copied with its files to packages in another tab', async ({ page, context }) => {
  const other = await context.newPage();
  await other.goto(gotoPath('/pck/'));
  await openPackages(other, [PLANT]);
  await other.getByRole('button', { name: /Edit/ }).click();
  const paste = other.getByRole('button', { name: 'Paste', exact: true });
  await expect(steps(other)).toHaveCount(1);
  await expect(paste).toBeHidden();

  await page.bringToFront();
  await openPackages(page, [MODEL]);
  await page.locator('input[placeholder^="Filter files"]').fill('.ecm');
  await page.locator('[data-file-path$=".ecm"]').click();
  await page.getByRole('button', { name: 'Copy model' }).click();
  const result = page.getByTestId('copy-result');
  await expect(result).toContainText(/Copied \d+ files, \d+ not found/);
  await result.getByText('Not in the open archives').click();
  await expect(result.getByText('← gfx/container_v58.gfx').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(result).toBeHidden();

  // The other tab offers the model at once.
  await other.bringToFront();
  await paste.click();
  const window = other.getByTestId('apply-patch');
  await expect(window).toContainText('No open package has the folder gfx/');
  await expect(window).toContainText('Not found when the model was copied (');
  await window.getByRole('button', { name: /^Paste \d+ files/ }).click();
  await expect(steps(other).first()).toContainText(/Pasted .*\.ecm · \d+ skipped/);

  // The files are the same as in the first tab.
  const pasted = await other.evaluate(() => window.__autoangelPck!.getSlots()[0].fileList);
  const copied = (await page.evaluate(() => window.__autoangelPck!.getSlots()[0].fileList))
    .filter((p) => p.startsWith('models/'));
  expect(copied.length).toBeGreaterThan(1);
  for (const file of copied) {
    expect(pasted).toContain(file);
    expect(await readFile(other, file)).toEqual(await readFile(page, file));
  }

  // It can be pasted again, e.g. into one more client, but here the files are already there.
  await paste.click();
  await expect(window).toContainText('The same file is already there');
  await expect(window.getByRole('button', { name: 'Paste 0 files' })).toBeDisabled();
});

test('looks of copying and pasting a model', async ({ page }) => {
  await page.addStyleTag({ content: FONT_CSS });
  await openPackages(page, [BROKEN]);
  await openFile(page, 'models/doll.ecm');
  const copy = page.getByRole('button', { name: 'Copy model' });
  await expect(copy).toHaveScreenshot('copy-model.png', SHOT);
  await copy.click();
  const result = page.getByTestId('copy-result');
  await expect(result).toContainText('Copied');
  await page.mouse.move(0, 0);
  await expect(result).toHaveScreenshot('copy-result.png', SHOT);

  // To packages of another client, later in the same tab.
  await page.reload();
  await page.addStyleTag({ content: FONT_CSS });
  await openPackages(page, [PLANT]);
  await page.getByRole('button', { name: /Edit/ }).click();
  await expect(page.getByLabel('Edit history').locator('header')).toHaveScreenshot('paste.png', SHOT);
  const paste = page.getByRole('button', { name: 'Paste', exact: true });
  const window = page.getByTestId('apply-patch');
  await paste.click();
  await expect(window).toContainText('Ready (2)');
  await expect(window).toHaveScreenshot('paste-new.png', SHOT);
  await window.getByRole('button', { name: 'Paste 2 files' }).click();
  await expect(steps(page)).toHaveCount(2);

  // The files differ there now.
  for (const name of ['doll', 'hat']) {
    await openFile(page, `models/${name}.ecm`);
    await pick(page, 'replace', 'a.ecm', `another ${name}`);
  }
  await expect(steps(page)).toHaveCount(4);
  await paste.click();
  const all = window.getByLabel('Replace all 2 files');
  await window.getByLabel('Replace the existing file: models/hat.ecm').check();
  await expect(all).toBeChecked({ indeterminate: true });
  await expect(window).toContainText('1 existing file stays as it is');
  await expect(window).toHaveScreenshot('paste-differing.png', SHOT);
  await all.click();
  await expect(window).not.toContainText('stays as it is');
  await window.getByRole('button', { name: 'Paste 2 files' }).click();
  await expect(steps(page)).toHaveCount(5);
  expect((await readFile(page, 'models/doll.ecm')).toString()).not.toBe('another doll');
});

/** Let the page pick its private folder, as a real one needs a person. */
const useTestFolder = (page: Page) => page.evaluate(() => {
  window.showDirectoryPicker = () => navigator.storage.getDirectory();
});

/** Files in the folder by path. */
const savedFiles = async (page: Page): Promise<Record<string, Buffer>> => {
  const files = await page.evaluate(async () => {
    const out: Record<string, number[]> = {};
    const root = await navigator.storage.getDirectory();
    for await (const folder of root.keys()) {
      const handle = await root.getDirectoryHandle(folder);
      for await (const name of handle.keys()) {
        const file = await (await handle.getFileHandle(name)).getFile();
        out[`${folder}/${name}`] = [...new Uint8Array(await file.arrayBuffer())];
      }
      out[`${folder}/`] = [];
    }
    return out;
  });
  return Object.fromEntries(Object.entries(files).map(([name, data]) => [name, Buffer.from(data)]));
};

test('packages with the edits are saved and open again', async ({ page }) => {
  await page.addStyleTag({ content: FONT_CSS });
  await openPackages(page, [CONFIGS, PLANT]);
  await openFile(page, TEXT);
  await page.getByRole('button', { name: /Edit/ }).click();
  await pick(page, 'replace', 'a.txt', 'replaced');
  await expect(page.locator('pre code')).toContainText('replaced');
  await addFile(page, ADDED, 'added');
  await expect(page.locator('pre code')).toContainText('added');
  await openFile(page, DELETED);
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(steps(page)).toHaveCount(4);
  const list = (p: Page) => p.evaluate(() =>
    window.__autoangelPck!.getSlots().find((s) => s.stem === 'configs')!.fileList.sort());
  const expected = await list(page);

  const window = page.getByTestId('save-packages');
  await page.getByRole('button', { name: /Save packages/ }).click();
  await expect(window.getByRole('listitem')).toHaveText([/^configs.pck3 changes/]);
  await expect(window).toHaveScreenshot('save-packages.png', SHOT);
  // While the browser asks for a folder, the window stays open and cannot start once more.
  await page.evaluate(() => {
    window.showDirectoryPicker = () => new Promise((resolve) => {
      window.addEventListener('test-folder', () => resolve(navigator.storage.getDirectory()), { once: true });
    });
  });
  await page.getByRole('button', { name: /Choose a folder/ }).click();
  await expect(page.getByRole('button', { name: /Choose a folder/ })).toBeDisabled();
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.dispatchEvent(new Event('test-folder')));
  await expect(window).toContainText('Packages are saved');
  await expect(window).toContainText('They open and have 3 changes');
  await window.getByRole('button', { name: 'Done' }).click();
  await expect(steps(page)).toHaveCount(4);

  const files = await savedFiles(page);
  const names = Object.keys(files).sort();
  expect(names).toEqual([
    expect.stringMatching(/^autoangel-\d{4}(-\d\d){5}\/$/),
    expect.stringMatching(/\/configs.pck$/),
  ]);
  const copy = path.join(mkdtempSync(path.join(tmpdir(), 'pck-edit-')), 'configs.pck');
  writeFileSync(copy, files[names[1]]);
  await page.reload();
  await openPackages(page, [copy]);
  expect(await list(page)).toEqual(expected);
  expect((await readFile(page, TEXT)).toString()).toBe('replaced');
  expect((await readFile(page, ADDED)).toString()).toBe('added');
});

test('the open packages are replaced with the edited ones', async ({ page }) => {
  await page.addStyleTag({ content: FONT_CSS });
  // The browser's private folder stands for the one on the disk, so the packages are opened from it.
  const putPackage = (name: string, source: string) => page.evaluate(async ([name, data]) => {
    const root = await navigator.storage.getDirectory();
    const writable = await (await root.getFileHandle(name, { create: true })).createWritable();
    await writable.write(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)));
    await writable.close();
  }, [name, readFileSync(source).toString('base64')]);
  await putPackage('configs.pck', CONFIGS);
  await putPackage('plant.pck', PLANT);
  await useTestFolder(page);
  await page.evaluate(() => {
    window.showOpenFilePicker = async () => {
      const root = await navigator.storage.getDirectory();
      return [await root.getFileHandle('configs.pck'), await root.getFileHandle('plant.pck')];
    };
  });
  await page.getByTestId('package-add').click();
  await expect(page.locator('footer')).toContainText('2 packages');
  const original = await readFile(page, TEXT);

  await openFile(page, TEXT);
  await page.getByRole('button', { name: /Edit/ }).click();
  await pick(page, 'replace', 'a.txt', 'replaced');
  await expect(page.locator('pre code')).toContainText('replaced');
  await addFile(page, ADDED, 'added');
  await expect(steps(page)).toHaveCount(3);

  const window = page.getByTestId('save-packages');
  await page.getByRole('button', { name: /Save packages/ }).click();
  await page.getByLabel('Replace the open packages').check();
  await expect(window).toHaveScreenshot('replace-packages.png', SHOT);
  const download = page.waitForEvent('download');
  await window.getByRole('button', { name: /Replace the package/ }).click();
  const undo = await download;
  expect(undo.suggestedFilename()).toBe('configs-undo.diff');
  await expect(window).toContainText('Packages are replaced');
  await window.getByRole('button', { name: 'Done' }).click();

  // The new files are open, without any changes.
  await expect(page.locator('footer')).toContainText('2 packages');
  await expect(page.getByLabel('Edit history')).toBeHidden();
  expect((await readFile(page, TEXT)).toString()).toBe('replaced');
  expect((await readFile(page, ADDED)).toString()).toBe('added');
  expect(await page.evaluate(async () => {
    const names: string[] = [];
    for await (const name of (await navigator.storage.getDirectory()).keys()) names.push(name);
    return names.sort();
  })).toEqual(['configs.pck', 'plant.pck']);

  // The downloaded patch restores the files.
  await page.getByRole('button', { name: /Edit/ }).click();
  await page.getByTestId('patch-input').setInputFiles(await undo.path());
  await page.getByRole('button', { name: 'Apply to 2 files' }).click();
  await expect(steps(page)).toHaveCount(2);
  expect(await readFile(page, TEXT)).toEqual(original);
  await openFile(page, ADDED);
  await expect(page.getByText('This file is deleted')).toBeVisible();
});

test('nothing is left of packages that could not be saved', async ({ page }) => {
  await useTestFolder(page);
  const pck = path.join(mkdtempSync(path.join(tmpdir(), 'pck-edit-')), 'configs.pck');
  copyFileSync(CONFIGS, pck);
  await openPackages(page, [pck]);
  await openFile(page, TEXT);
  await page.getByRole('button', { name: /Edit/ }).click();
  await pick(page, 'replace', 'a.txt', 'replaced');
  await expect(steps(page)).toHaveCount(2);

  // The browser does not read a file that has changed since it was opened.
  appendFileSync(pck, 'x');
  await page.getByRole('button', { name: /Save packages/ }).click();
  await page.getByRole('button', { name: /Choose a folder/ }).click();
  const window = page.getByTestId('save-packages');
  await expect(window).toContainText('The packages were changed on the disk.');
  expect(await savedFiles(page)).toEqual({});
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(steps(page)).toHaveCount(2);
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

test('a patch is applied to the game folder, in packages and outside of them', async ({ page }) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pck-client-'));
  const git = (...args: string[]) => execFileSync('git', ['-C', dir, ...args]);
  const write = (name: string, data: Buffer | string) => {
    mkdirSync(path.join(dir, path.dirname(name)), { recursive: true });
    writeFileSync(path.join(dir, name), data);
  };
  await openPackages(page, [CONFIGS]);
  const text = await readFile(page, TEXT);
  await page.reload();
  git('init', '-q');
  write(TEXT, text);
  write('maps/a33/a33.ecwld', Buffer.from('\0world'));
  git('add', '.');
  write(TEXT, 'changed');
  write('maps/a33/a33.ecwld', Buffer.from('\0changed world'));
  write('maps/a33/new.txt', 'added');
  git('add', '-N', '.');
  const patch = path.join(mkdtempSync(path.join(tmpdir(), 'pck-client-')), 'house.patch');
  writeFileSync(patch, git('diff', '--binary', '--full-index'));

  await page.evaluate(async (pck) => {
    const root = await navigator.storage.getDirectory();
    const put = async (folder: FileSystemDirectoryHandle, name: string, data: Uint8Array<ArrayBuffer>) => {
      const writable = await (await folder.getFileHandle(name, { create: true })).createWritable();
      await writable.write(data);
      await writable.close();
    };
    await put(root, 'configs.pck', Uint8Array.from(atob(pck), (c) => c.charCodeAt(0)));
    const maps = await root.getDirectoryHandle('maps', { create: true });
    await put(await maps.getDirectoryHandle('a33', { create: true }), 'a33.ecwld', new TextEncoder().encode('\0world'));
  }, readFileSync(CONFIGS).toString('base64'));
  await useTestFolder(page);
  const mapFiles = () => page.evaluate(async () => {
    const maps = await (await navigator.storage.getDirectory()).getDirectoryHandle('maps');
    const folder = await maps.getDirectoryHandle('a33');
    const out: Record<string, string> = {};
    for await (const name of folder.keys()) out[name] = await (await (await folder.getFileHandle(name)).getFile()).text();
    return out;
  });

  const window = page.getByTestId('client-patch');
  const applyPatch = async (file: string) => {
    await page.getByRole('button', { name: 'Apply it to the game folder' }).click();
    await page.getByTestId('client-patch-input').setInputFiles(file);
    await window.getByRole('button', { name: /Choose a folder/ }).click();
    await expect(window.getByRole('list', { name: 'Ready' }).locator('li')).toHaveCount(3);
    const download = page.waitForEvent('download');
    await window.getByRole('button', { name: 'Apply to 3 files' }).click();
    const undo = await (await download).path();
    await expect(window).toContainText('The patch is applied');
    await window.getByRole('button', { name: 'Done' }).click();
    return undo;
  };
  const undo = await applyPatch(patch);
  expect(await mapFiles()).toEqual({ 'a33.ecwld': '\0changed world', 'new.txt': 'added' });

  // The downloaded patch restores the files.
  await applyPatch(undo);
  expect(await mapFiles()).toEqual({ 'a33.ecwld': '\0world' });
  await page.evaluate(() => {
    window.showOpenFilePicker = async () =>
      [await (await navigator.storage.getDirectory()).getFileHandle('configs.pck')];
  });
  await page.getByTestId('empty-drop-panel').click();
  await expect(page.locator('footer')).toContainText('1 package');
  expect(await readFile(page, TEXT)).toEqual(text);
});
