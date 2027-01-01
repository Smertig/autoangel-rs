import { test, expect, type Page } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';
import { gotoPath } from './helpers';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PCK_FILE = path.resolve(__dirname, '../../test_data/packages/models_carnivore_plant.pck');

/** Calls a tool the way the relay does. */
async function callTool(page: Page, name: string, input: object = {}) {
  return page.evaluate(async ([name, input]) => {
    const context = document.modelContext!;
    const tool = (await context.getTools()).find((t) => t.name === name)!;
    return JSON.parse(await context.executeTool(tool, input));
  }, [name, input] as const);
}

test('agent finds, opens, captures and downloads files while it has access', async ({ page }) => {
  // Without the relay, a program outside the browser, its page would only search for it.
  let widget = { status: 503, body: '' };
  await page.route('**/webmcp-local-relay@*/**', (route) => route.fulfill({
    ...widget, contentType: 'text/html', headers: { 'Access-Control-Allow-Origin': '*' },
  }));
  await page.goto(gotoPath('/pck/'));
  await page.getByTestId('package-add').locator('input[type="file"]').setInputFiles(PCK_FILE);
  await expect(page.locator('footer')).toContainText('1 package');
  const connect = page.getByRole('button', { name: 'Connect agent' });
  const disconnect = page.getByRole('button', { name: 'Agent access on' });
  const relay = page.locator('iframe[title="Agent relay"]');

  await connect.click();
  await expect(page.getByText('Failed to load the agent relay: HTTP 503')).toBeVisible();
  await expect(connect).toBeVisible();

  widget = { status: 200, body: '<html><head></head></html>' };
  await connect.click();
  await disconnect.click();
  await connect.click();
  await expect(relay).toHaveCount(1);

  const { files } = await callTool(page, 'find_files', { query: '.ecm' });
  const { pkgId, path: ecm } = files[0];
  expect((await callTool(page, 'screenshot')).isError).toBe(true);

  await callTool(page, 'open_file', { pkgId, path: ecm });
  await expect(page.locator('.model-active canvas')).toBeVisible({ timeout: 15000 });
  const { packages, openFile } = await callTool(page, 'list_packages');
  expect(packages).toMatchObject([{ pkgId, pckName: 'models_carnivore_plant.pck' }]);
  expect(openFile).toEqual({ pkgId, path: ecm });

  const { content: [image] } = await callTool(page, 'screenshot');
  expect(image).toMatchObject({ type: 'image', mimeType: 'image/webp' });
  expect(image.data.length).toBeGreaterThan(1000);

  const download = page.waitForEvent('download');
  const { fileName } = await callTool(page, 'download_file', { pkgId, path: ecm });
  expect((await download).suggestedFilename()).toBe(fileName);

  const missing = await callTool(page, 'download_file', { pkgId, path: 'missing.ecm' });
  expect(missing).toMatchObject({ isError: true, content: [{ text: expect.stringContaining('File not found') }] });

  await disconnect.click();
  await expect(relay).toHaveCount(0);
  expect(await page.evaluate(async () => (await document.modelContext!.getTools()).length)).toBe(0);
});
