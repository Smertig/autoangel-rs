import { test, expect, type Page, type WebSocketRoute } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';
import { FONT_CSS, SHOT, gotoPath } from './helpers';
import { MockRelay } from './share-relay-mock';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LEFT_PCK = path.resolve(__dirname, 'fixtures/left.pck');
const RIGHT_PCK = path.resolve(__dirname, 'fixtures/right.pck');

const SCREENSHOT_CSS = `${FONT_CSS}
  /* Keep toasts up and their countdown bar still while comparing. */
  [data-testid="toast-countdown"] { animation: none !important; }`;

async function preparePage(page: Page) {
  // Frozen wall clock and a zero performance clock: log times, uptime and durations
  // render the same on every run, while timers keep running normally.
  await page.clock.setFixedTime(new Date('2026-12-22T10:00:00'));
  await page.addInitScript((css) => {
    performance.now = () => 0;
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent = css;
      document.head.appendChild(style);
    });
  }, SCREENSHOT_CSS);
}

async function openPackage(page: Page, file: string) {
  await page.getByTestId('package-add').locator('input[type="file"]').setInputFiles(file);
}

/** Returns the invite link's `#share=…` fragment. */
async function startSharing(host: Page): Promise<string> {
  await host.getByTestId('share-toggle').click();
  await host.getByTestId('share-start').click();
  await host.getByTestId('share-confirm-start').click();
  const link = host.getByLabel('Share invite link');
  await expect(link).toHaveValue(/#share=/);
  return new URL(await link.inputValue()).hash;
}

let relay: MockRelay;
test.afterEach(async () => {
  await relay?.close();
});

test('host and guest share a session through the relay', async ({ context }) => {
  relay = await MockRelay.install(context);
  const host = await context.newPage();
  const guest = await context.newPage();
  await preparePage(host);
  await preparePage(guest);

  await host.goto(gotoPath('/pck/'));
  await expect(host.getByTestId('empty-drop-panel')).toBeVisible({ timeout: 15000 });
  await openPackage(host, LEFT_PCK);
  await expect(host.locator('[class*="treeItem"]').first()).toBeVisible({ timeout: 15000 });

  const shareHash = await startSharing(host);
  await host.keyboard.press('Escape');

  // Guest joins: the host hears about it.
  await guest.goto(gotoPath('/pck/') + shareHash);
  await expect(guest.locator('[class*="treeItem"]', { hasText: 'game.ini' })).toBeVisible({
    timeout: 15000,
  });
  await expect(host.getByTestId('share-guest-count')).toHaveText('1');
  await expect(host.getByTestId('toast')).toHaveText(/Guest A connected/);
  await expect(host.getByTestId('toast-stack')).toHaveScreenshot('host-toast-guest-connected.png', SHOT);

  // The guest's join and its list requests reach the host in no fixed order,
  // so clear them from the log to keep the popover screenshot below stable.
  await host.getByTestId('share-toggle').click();
  const logToggle = host.getByTestId('share-popover').getByText(/Activity log/);
  await logToggle.click();
  const activityLog = host.getByTestId('share-activity-log');
  await expect(activityLog).toContainText(/connected/);
  await expect(activityLog).toContainText(/package list/);
  await expect(activityLog).toContainText(/file list of left\.pck/);
  await host.getByTestId('share-popover').getByRole('button', { name: 'Clear' }).click();
  await logToggle.click();
  await host.keyboard.press('Escape');

  // Guest downloads: one file finishes, one stops halfway, one waits for the host.
  await guest.locator('[class*="treeItem"]', { hasText: 'game.ini' }).click();
  await expect(guest.locator('pre code')).toContainText('fps=60');
  relay.streamHalf(/unchanged\.txt$/);
  relay.holdFiles(/icon\.png$/);
  await guest.locator('[class*="treeItem"]', { hasText: 'unchanged.txt' }).click();
  await guest.locator('[class*="treeItem"]', { hasText: 'icon.png' }).click();
  const indicator = guest.getByTestId('transfer-indicator');
  await expect(indicator).toContainText('loading');
  await indicator.hover();
  const transfers = guest.getByTestId('transfer-popover');
  await expect(transfers).toContainText('waiting for host…');
  await expect(transfers).toContainText(/unchanged\.txt22 B \/ 45 B · 48%/);
  await expect(transfers).toContainText(/left\.pck:configs\/game\.ini38 B · 0ms/);
  await expect(transfers).toHaveScreenshot('guest-transfers-loading.png', SHOT);

  // The list fits the window and stays open while the pointer crosses the gap to it.
  const toggleBox = (await indicator.boundingBox())!;
  const listBox = (await transfers.boundingBox())!;
  expect(listBox.x).toBeGreaterThanOrEqual(0);
  expect(listBox.x + listBox.width).toBeLessThanOrEqual(guest.viewportSize()!.width);
  const toggleX = toggleBox.x + toggleBox.width / 2;
  await guest.mouse.move(toggleX, toggleBox.y + toggleBox.height / 2);
  await guest.mouse.move(toggleX, listBox.y + 20, { steps: 30 });
  await expect(transfers).toBeVisible();

  relay.releaseFiles();
  relay.finishStreams();
  await expect(indicator).not.toContainText('loading');
  await expect(transfers).toContainText(/Total: \d+ files/);

  // Host popover: guest, stats, shared package and labelled log.
  await host.getByTestId('share-toggle').click();
  const popover = host.getByTestId('share-popover');
  await expect(host.getByTestId('share-status')).toHaveText('Live · 1 guest connected');
  await expect(host.getByTestId('share-stats')).toContainText('requests');
  await expect(host.getByTestId('share-items')).toContainText('left.pck');
  await popover.getByText(/Activity log/).click();
  await expect(host.getByTestId('share-activity-log')).toContainText(/Guest A.*configs\/icon\.png/);
  await expect(popover).toHaveScreenshot('host-popover-live.png', {
    ...SHOT,
    mask: [host.getByLabel('Share invite link')],
  });
  await host.keyboard.press('Escape');

  // Collapsed button: guests, requests and the time of the last one.
  await host.mouse.move(0, 0);
  await expect(host.getByTestId('share-summary')).toHaveText(/^\d+ req · just now$/);
  await expect(host.getByTestId('share-toggle')).toHaveScreenshot('host-toggle-live.png', SHOT);
  await expect(host).toHaveTitle('(1) just now · PCK Viewer');

  // Host opens another package: the guest is told and the new chip lights up.
  await openPackage(host, RIGHT_PCK);
  await expect(host.getByTestId('package-chip')).toHaveCount(2, { timeout: 15000 });
  await expect(guest.getByTestId('toast')).toHaveText(/Host opened right\.pck/);
  await expect(guest.locator('[data-testid="package-chip"][data-highlighted]')).toHaveCount(1);
  await expect(guest.getByTestId('toast-stack')).toHaveScreenshot('guest-toast-host-opened.png', SHOT);

  // Guest leaves: its event stream closes and the host is told.
  await guest.getByRole('button', { name: 'Leave' }).click();
  await expect(host.getByTestId('share-guest-count')).toHaveCount(0);
  await expect(host.getByTestId('toast').last()).toHaveText(/Guest A disconnected/);
});

test('collapsed share button shows the session state', async ({ context }) => {
  // Drives the host socket by hand instead of MockRelay to stop in each state.
  let socket: WebSocketRoute | undefined;
  await context.routeWebSocket(/\/room\/[^/]+\/host$/, (ws) => {
    socket = ws;
  });
  const host = await context.newPage();
  await preparePage(host);
  await host.goto(gotoPath('/pck/'));
  await expect(host.getByTestId('empty-drop-panel')).toBeVisible({ timeout: 15000 });
  await openPackage(host, LEFT_PCK);
  await expect(host.locator('[class*="treeItem"]').first()).toBeVisible({ timeout: 15000 });

  const toggle = host.getByTestId('share-toggle');
  const summary = host.getByTestId('share-summary');
  await toggle.click();
  await host.getByTestId('share-start').click();
  await host.getByTestId('share-confirm-start').click();
  await host.keyboard.press('Escape');
  await host.mouse.move(0, 0);
  await expect(summary).toHaveText('connecting…');
  await expect(toggle).toHaveScreenshot('host-toggle-connecting.png', SHOT);

  await expect.poll(() => socket).toBeDefined();
  socket!.send(JSON.stringify({ t: 'ready', hostToken: 'mock-token' }));
  await expect(summary).toHaveText('no requests yet');
  await expect(toggle).toHaveScreenshot('host-toggle-no-requests.png', SHOT);

  // Reconnect attempts get no answer, so the state stays.
  await socket!.close();
  await expect(summary).toHaveText('reconnecting…');
  await expect(toggle).toHaveScreenshot('host-toggle-reconnecting.png', SHOT);
});

test('host sees the name a guest joined with', async ({ context }) => {
  relay = await MockRelay.install(context);
  const host = await context.newPage();
  const guest = await context.newPage();
  await preparePage(host);

  await host.goto(gotoPath('/pck/'));
  await expect(host.getByTestId('empty-drop-panel')).toBeVisible({ timeout: 15000 });
  await openPackage(host, LEFT_PCK);
  await expect(host.locator('[class*="treeItem"]').first()).toBeVisible({ timeout: 15000 });
  const shareHash = await startSharing(host);

  await guest.goto(`${gotoPath('/pck/')}${shareHash}&name=${encodeURIComponent('Claude Code: GFX rings')}`);
  await expect(guest.locator('[class*="treeItem"]', { hasText: 'game.ini' })).toBeVisible({
    timeout: 15000,
  });
  await expect(host.getByTestId('toast')).toHaveText(/Claude Code: GFX rings \(Guest A\) connected/);
  // Package list and file list.
  const guests = host.getByTestId('share-guests');
  await expect(guests).toContainText('2 requests');
  await expect(guests).toHaveScreenshot('host-guest-named.png', SHOT);

  await host.getByTestId('share-popover').getByText(/Activity log/).click();
  await expect(host.getByTestId('share-activity-log')).toContainText(
    /Claude Code: GFX ringsfile list of left\.pck/,
  );

  // The name leaves the address bar together with the code.
  await guest.getByRole('button', { name: 'Leave' }).click();
  expect(new URL(guest.url()).hash).toBe('');
  await expect(host.getByTestId('toast').last()).toHaveText(
    /Claude Code: GFX rings \(Guest A\) disconnected/,
  );
});

test('guest sees each step of joining a session', async ({ context }) => {
  relay = await MockRelay.install(context);
  const host = await context.newPage();
  const guest = await context.newPage();
  await preparePage(guest);
  // A fixed room code instead of the random one the host would generate.
  await host.addInitScript(() => {
    crypto.getRandomValues = (array) => {
      new Uint8Array(array!.buffer).fill(0).forEach((_, i, a) => (a[i] = i));
      return array;
    };
  });

  await host.goto(gotoPath('/pck/'));
  await expect(host.getByTestId('empty-drop-panel')).toBeVisible({ timeout: 15000 });
  await openPackage(host, LEFT_PCK);
  await expect(host.locator('[class*="treeItem"]').first()).toBeVisible({ timeout: 15000 });
  const shareHash = await startSharing(host);

  relay.holdEvents();
  relay.holdFiles(/^manifest$/);
  relay.streamHalf(/^file-list:1$/);
  await guest.goto(gotoPath('/pck/') + shareHash);
  const card = guest.getByTestId('join-progress');
  const step = card.locator('[aria-current="step"]');
  await expect(step).toHaveText('Connecting to relay…');
  await expect(card).toHaveScreenshot('guest-join-relay.png', SHOT);

  relay.releaseEvents();
  await expect(step).toHaveText('Waiting for host…');
  await expect(card).toHaveScreenshot('guest-join-host.png', SHOT);

  relay.releaseFiles();
  await expect(step).toHaveText(/Loading file lists…\d+ B \/ \d+ B/);
  await expect(card).toContainText(/\d+%/);
  await expect(card).toHaveScreenshot('guest-join-lists.png', SHOT);
  const chips = guest.getByTestId('package-chip');
  await expect(chips).toHaveAttribute('data-state', 'loading');
  await expect(chips).toHaveScreenshot('guest-chip-loading.png', SHOT);

  relay.finishStreams();
  await expect(guest.locator('[class*="treeItem"]', { hasText: 'game.ini' })).toBeVisible();
  await expect(card).toHaveCount(0);

  // Another package loads while the first stays browsable.
  relay.holdFiles(/^file-list:2$/);
  await host.keyboard.press('Escape');
  await openPackage(host, RIGHT_PCK);
  await expect(host.getByTestId('package-chip')).toHaveCount(2, { timeout: 15000 });
  await expect(guest.locator('[data-testid="package-chip"][data-state="loading"]')).toContainText('right');
  await guest.locator('[class*="treeItem"]', { hasText: 'game.ini' }).click();
  await expect(guest.locator('pre code')).toContainText('fps=60');
  relay.releaseFiles();
  await expect(guest.locator('[data-testid="package-chip"][data-state="loaded"]')).toHaveCount(2);

  // A session with no packages left is not a loading one.
  await host.getByRole('button', { name: 'Remove left' }).click();
  await host.getByRole('button', { name: 'Remove right' }).click();
  await expect(guest.getByText('Host has no packages open.')).toBeVisible();
  await expect(card).toHaveCount(0);
});

test('guest sees host index references only while the host indexes', async ({ context }) => {
  const MODELS_PCK = path.resolve(__dirname, '../../test_data/packages/models_carnivore_plant.pck');
  const ECM = '利齿绿萼.ecm';
  const SMD = '花苞食人花.smd';
  relay = await MockRelay.install(context);
  const host = await context.newPage();
  const guest = await context.newPage();

  await host.goto(gotoPath('/pck/'));
  await expect(host.getByTestId('empty-drop-panel')).toBeVisible({ timeout: 15000 });
  await openPackage(host, MODELS_PCK);
  await expect(host.locator('[class*="treeItem"]').first()).toBeVisible({ timeout: 15000 });
  const shareHash = await startSharing(host);
  await host.keyboard.press('Escape');

  // Indexing off on the host: like the host, the guest has no panel and says so in the footer.
  await guest.goto(gotoPath('/pck/') + shareHash);
  const guestEcm = guest.locator('[class*="treeItem"]', { hasText: ECM });
  await expect(guestEcm).toBeVisible({ timeout: 15000 });
  await guestEcm.click();
  await expect(guest.getByText('indexing off')).toBeVisible();
  await expect(guest.getByRole('button', { name: 'enable' })).toHaveCount(0);
  await expect(guest.getByRole('heading', { name: 'References' })).toHaveCount(0);

  // The host turns indexing on and finishes the sweep: the guest gets the panel.
  // `handleEnableIndexing` no-ops until the session upsert settles, so retry the click.
  const enable = host.getByRole('button', { name: 'enable' });
  await expect(async () => {
    await enable.click({ timeout: 1000 });
    await expect(enable).toBeHidden({ timeout: 1000 });
  }).toPass({ timeout: 15000 });
  await expect(host.getByText(/\d+ references?/)).toBeVisible({ timeout: 60000 });
  await expect(guest.getByText('indexing off')).toHaveCount(0);
  await expect(guest.getByRole('heading', { name: 'References' })).toBeVisible();

  // References of the selected file come from the host's index and navigate on click.
  await guestEcm.click();
  const smdRef = guest.getByRole('button', { name: SMD, exact: false });
  await expect(smdRef).toBeVisible({ timeout: 15000 });
  await smdRef.click();
  await expect(guest.locator('[class*="breadcrumb"]')).toContainText(SMD);
  await expect(guest.getByRole('button', { name: ECM, exact: false })).toBeVisible();

  // Turning indexing off on the host takes the panel away again.
  await host.getByRole('button', { name: 'disable' }).click();
  await expect(guest.getByRole('heading', { name: 'References' })).toHaveCount(0);
  await expect(guest.getByText('indexing off')).toBeVisible();
});

test('guest sees the host\'s edits', async ({ context }) => {
  relay = await MockRelay.install(context);
  const host = await context.newPage();
  const guest = await context.newPage();
  await host.goto(gotoPath('/pck/'));
  await openPackage(host, LEFT_PCK);
  await host.locator('[class*="treeItem"]', { hasText: 'game.ini' }).click({ timeout: 15000 });
  const shareHash = await startSharing(host);
  await host.keyboard.press('Escape');
  await guest.goto(gotoPath('/pck/') + shareHash);
  const added = guest.locator('[class*="treeItem"]', { hasText: 'added.ini' });
  await expect(guest.locator('[class*="treeItem"]', { hasText: 'game.ini' })).toBeVisible({
    timeout: 15000,
  });

  await host.getByRole('button', { name: /Edit/ }).click();
  await host.getByTestId('add-input').setInputFiles({
    name: 'added.ini', mimeType: 'text/plain', buffer: Buffer.from('added=1'),
  });
  await host.getByRole('button', { name: 'Add', exact: true }).click();
  await added.click();
  await expect(guest.locator('pre code')).toContainText('added=1');
  await expect(guest.getByRole('button', { name: /Edit/ })).toBeHidden();

  await host.getByTestId('replace-input').setInputFiles({
    name: 'a.ini', mimeType: 'text/plain', buffer: Buffer.from('replaced=1'),
  });
  await expect(guest.locator('pre code')).toContainText('replaced=1');

  await host.getByRole('button', { name: 'Original', exact: true }).click();
  await expect(added).toBeHidden();
});
