/**
 * The cards of the auth pages take their full width (`max-w-md`, 28rem = 448 px) on a wide screen, and fit a phone.
 *
 * `SlimLayout` centres its page in a flex `<main>`, as the Nuxt template's `slim.vue` does. In Nuxt the page's root
 * `<div class="w-full max-w-md">` IS the flex item. Angular puts the page component's host element in between: the host
 * became the flex item, shrank to its content, and `w-full` inside it resolved against that, so the login card measured
 * 280 px and the forgot-password card 256 px on a 1200 px screen (2026-12-01). The layout now lets the routed page's
 * host generate no box of its own, which makes the page's root element the flex item again.
 */
import { expect, test } from '@playwright/test';
import { gotoAndWaitForHydration } from '@lenne.tech/ng-base/testing';

/** The width of the page's card (`lt-page-card`'s `<section hlmCard>`) and its left/right edges. */
async function cardBox(page: import('@playwright/test').Page) {
  const box = await page.locator('lt-page-card section').first().boundingBox();
  if (!box) {
    throw new Error('card not rendered');
  }
  return { left: box.x, right: box.x + box.width, width: box.width };
}

for (const path of ['/auth/login', '/auth/forgot-password', '/auth/register']) {
  test.describe(`${path}: card width`, () => {
    test('uses its full width on a wide screen and stays centred', async ({ page }) => {
      await page.setViewportSize({ height: 900, width: 1280 });
      await gotoAndWaitForHydration(page, path);
      const card = await cardBox(page);

      // 448 px wrapper minus the card's own 16 px gutter on each side: 416 px. Before the fix it was 224 to 248 px.
      expect(card.width).toBeGreaterThanOrEqual(400);
      expect(card.width).toBeLessThanOrEqual(448);
      expect(Math.abs(card.left - (1280 - card.right))).toBeLessThanOrEqual(2);
    });

    test('fits a phone without horizontal overflow', async ({ page }) => {
      await page.setViewportSize({ height: 844, width: 390 });
      await gotoAndWaitForHydration(page, path);
      const card = await cardBox(page);

      expect(card.left).toBeGreaterThanOrEqual(0);
      expect(card.right).toBeLessThanOrEqual(390);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    });
  });
}
