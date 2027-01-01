import { test, expect } from '@playwright/test';

for (const path of ['/pck/', '/pck-diff/']) {
  for (const width of [390, 412, 540, 1300]) {
    test(`keys popover fits in the window and does not move ${path} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      await page.goto(path);
      const toggle = page.getByRole('button', { name: 'Keys' }).last();
      // Unlike a bounding box, not affected by the animation in which the page appears.
      const headerHeight = () => page.locator('header').first().evaluate((e) => e.offsetHeight);
      await expect(toggle).toBeVisible();
      // This status takes a place in the header until the page has loaded.
      await expect(page.getByText('Loading WASM…')).toBeHidden();
      const heightBefore = await headerHeight();

      await toggle.click();
      const popover = page.getByTestId('keys-popover');
      await expect(popover).toBeVisible();
      const box = (await popover.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(await headerHeight()).toBe(heightBefore);

      // The fields are on top of the page and can be edited.
      await popover.getByLabel('Guard 2').click();
      await popover.getByLabel('Guard 2').fill('0x1');
      await page.keyboard.press('Escape');
      await expect(popover).toBeHidden();
    });
  }
}
