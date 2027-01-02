import { test, expect, type Page, type WebSocketRoute } from '@playwright/test';
import { once } from 'events';
import { createServer } from 'http';
import type { AddressInfo } from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import { callTool, FONT_CSS, gotoPath, SHOT } from './helpers';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PCK_FILE = path.resolve(__dirname, '../../test_data/packages/models_carnivore_plant.pck');
const CONFIGS = path.resolve(__dirname, '../../test_data/packages/configs.pck');

/** The link has the port, which differs between runs. */
const withoutLink = (page: Page) => ({ ...SHOT, mask: [page.getByLabel('Link for the agent')] });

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
    await expect(popover).toHaveScreenshot(`agent-popover-${state}.png`, withoutLink(page));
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

test('agent changes files once allowed, and undoes only its own steps', async ({ page }) => {
  const server = createServer((_, response) => {
    response.writeHead(200, { 'Access-Control-Allow-Origin': '*' }).end('served');
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;

  await page.route('**/webmcp-local-relay@*/**', (route) => route.fulfill({
    body: '<html><head></head></html>', contentType: 'text/html', headers: { 'Access-Control-Allow-Origin': '*' },
  }));
  await page.goto(gotoPath('/pck/'));
  await page.getByTestId('package-add').locator('input[type="file"]').setInputFiles(CONFIGS);
  await expect(page.locator('footer')).toContainText('1 package');
  await page.getByRole('button', { name: 'Agent', exact: true }).click();
  await page.getByRole('button', { name: 'Allow access' }).click();
  await expect(page.locator('iframe[title="Agent relay"]')).toHaveCount(1);

  const { packages: [{ pkgId }] } = await callTool(page, 'list_packages');
  const text = 'configs/actions_npc.txt';
  const change = {
    title: 'Made\nchanges',
    changes: [
      { pkgId, path: text, action: 'write', url },
      { pkgId, path: 'configs/angelica.cfg', action: 'rename', newPath: 'configs/new.cfg' },
    ],
  };
  expect(await callTool(page, 'change_files', change))
    .toMatchObject({ isError: true, content: [{ text: expect.stringContaining('Let agents change files') }] });

  await page.addStyleTag({ content: FONT_CSS });
  await page.getByLabel('Let agents change files').check();
  await expect(page.getByRole('dialog', { name: 'Agent access' }))
    .toHaveScreenshot('agent-popover-changes-allowed.png', withoutLink(page));
  expect((await callTool(page, 'change_files', change)).files).toEqual([
    { pkgId, path: text, status: 'modified', size: 6 },
    { pkgId, path: 'configs/new.cfg', status: 'added', size: expect.any(Number) },
    { pkgId, path: 'configs/angelica.cfg', status: 'deleted' },
  ]);
  server.close();
  const steps = page.getByLabel('Edit history').locator('li button');
  await expect(steps).toHaveText([/^Agent: Made changes/, /^Original archives/]);
  expect(await page.evaluate(([id, path]) => window.__autoangelPck!.readText(id, path), [pkgId, text] as const))
    .toBe('served');

  // Changes are added to the hidden ones after the user has left editing.
  await page.getByRole('button', { name: 'Original', exact: true }).click();
  expect(await callTool(page, 'list_changes')).toMatchObject({ editing: false, counts: { total: 3 } });
  await callTool(page, 'change_files', {
    title: 'Deleted it', changes: [{ pkgId, path: 'configs/new.cfg', action: 'delete' }],
  });
  await expect(steps).toHaveCount(3);
  expect(await callTool(page, 'list_changes')).toMatchObject({
    editing: true, counts: { total: 2 }, lastStep: { title: 'Deleted it', byAgent: true },
  });
  expect(await callTool(page, 'undo_change')).toEqual({ undone: 'Deleted it' });

  await callTool(page, 'open_file', { pkgId, path: text });
  await page.getByRole('button', { name: 'Revert to original' }).click();
  await expect(steps.first()).toContainText('Reverted actions_npc.txt');
  expect(await callTool(page, 'undo_change')).toMatchObject({ isError: true });
  await expect(steps).toHaveCount(3);
});
