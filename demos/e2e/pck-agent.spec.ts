import { test, expect, type Page, type WebSocketRoute } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';
import { FONT_CSS, gotoPath, SHOT } from './helpers';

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
  await page.addStyleTag({ content: FONT_CSS });
  await page.getByTestId('package-add').locator('input[type="file"]').setInputFiles(PCK_FILE);
  await expect(page.locator('footer')).toContainText('1 package');
  const button = page.getByRole('button', { name: 'Agent', exact: true });
  const relay = page.locator('iframe[title="Agent relay"]');
  const popover = page.getByRole('dialog', { name: 'Agent access' });
  const allow = popover.getByRole('button', { name: 'Allow access' });
  const stop = popover.getByRole('button', { name: 'Stop' });
  /** Expects the popover to be open, and leaves it so. */
  async function expectState(state: string, status: string) {
    await expect(popover).toContainText(status);
    await expect(popover).toHaveScreenshot(`agent-popover-${state}.png`, SHOT);
    await page.keyboard.press('Escape');
    await expect(popover).toBeHidden();
    await page.mouse.move(0, 0);
    await expect(button).toHaveScreenshot(`agent-button-${state}.png`, SHOT);
    await button.click();
  }

  await button.click();
  await allow.click();
  await expect(page.getByText('Failed to load the agent relay: HTTP 503')).toBeVisible();
  await expectState('off', 'Let AI agents on this computer use this tab');

  const guide = await page.request.get(await popover.getByLabel('Link for the agent').inputValue());
  expect(await guide.text()).toContain('# autoangel demos');

  widget = {
    status: 200,
    body: `<html><head></head><script>
      const connect = () => new WebSocket('ws://127.0.0.1:9333');
      connect();
      addEventListener('message', ({ data }) => { if (data.type === 'webmcp.connect') { connect(); connect(); } });
    </script></html>`,
  };
  const sockets: WebSocketRoute[] = [];
  await page.routeWebSocket('ws://127.0.0.1:9333', (ws) => { sockets.push(ws); });
  await allow.click();
  await stop.click();
  await allow.click();
  await expect(relay).toHaveCount(1);
  await expectState('waiting', 'Waiting for an agent on this computer');
  await expect.poll(() => sockets.length).toBeGreaterThan(0);
  const first = sockets.at(-1)!;
  const acceptPage = (socket: WebSocketRoute) => {
    socket.send(JSON.stringify({ type: 'server-hello', service: 'webmcp-local-relay', label: 'Test agent' }));
    socket.send(JSON.stringify({ type: 'hello/accepted' }));
  };
  first.send('not from the relay');
  acceptPage(first);
  await expectState('connected', 'Test agent is connected to this tab');
  const before = sockets.length;
  await first.close();
  await expect(popover).toContainText('Waiting for an agent on this computer');
  // The page searches again by itself, and the relay's widget may then connect twice.
  await expect.poll(() => sockets.length, { timeout: 10_000 }).toBeGreaterThanOrEqual(before + 2);
  const [second, third] = sockets.slice(before);
  acceptPage(second);
  acceptPage(third);
  await expect(popover).toContainText('Test agent is connected to this tab');
  await second.close();

  const { files } = await callTool(page, 'find_files', { query: '.ecm' });
  const { pkgId, path: ecm } = files[0];
  expect((await callTool(page, 'screenshot')).isError).toBe(true);

  await callTool(page, 'open_file', { pkgId, path: ecm });
  const { packages, openFile } = await callTool(page, 'list_packages');
  expect(packages).toMatchObject([{ pkgId, pckName: 'models_carnivore_plant.pck' }]);
  expect(openFile).toEqual({ pkgId, path: ecm });

  const { content: [image] } = await callTool(page, 'screenshot');
  expect(image).toMatchObject({ type: 'image', mimeType: 'image/webp' });
  expect(image.data.length).toBeGreaterThan(1000);
  await expect(popover).toContainText('Test agent is connected to this tab');
  await expect(page.locator(`[data-file-path="${ecm}"]`)).toBeVisible();

  const download = page.waitForEvent('download');
  const { fileName } = await callTool(page, 'download_file', { pkgId, path: ecm });
  expect((await download).suggestedFilename()).toBe(fileName);

  const archive = page.waitForEvent('download');
  const packed = await callTool(page, 'download_file', { pkgId, path: ecm, withDependencies: true });
  expect(packed.fileName).toBe(fileName.replace('.ecm', '.zip'));
  expect(packed.fileCount).toBeGreaterThan(1);
  expect((await archive).suggestedFilename()).toBe(packed.fileName);

  const missing = await callTool(page, 'download_file', { pkgId, path: 'missing.ecm' });
  expect(missing).toMatchObject({ isError: true, content: [{ text: expect.stringContaining('File not found') }] });

  await stop.click();
  await expect(relay).toHaveCount(0);
  expect(await page.evaluate(async () => (await document.modelContext!.getTools()).length)).toBe(0);
});
