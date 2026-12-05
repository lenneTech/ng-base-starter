/**
 * "Abmelden" while a session check of the page is still on its way: the late answer must not sign the visitor back in.
 *
 * The app start and `DefaultLayout` check the session with `GET /iam/get-session`. When the visitor signed out before
 * that answer arrived, ng-base up to 22.1.5 wrote the user from the late answer back into the auth-state cookie: name
 * and e-mail stayed in a client-readable cookie after "Abmelden", and the next full load of `/auth/login` was sent on
 * to `/app` by the server-side `guestGuard` (the flake of `auth-multiple-passkeys.spec.ts` in JWT mode, 2026-11-25 and
 * 2026-12-01). The test forces that order: the API answers the check while the session is alive, and the page gets the
 * answer only after the sign-out.
 */
import { expect, test } from '@playwright/test';
import type { BrowserContext } from '@playwright/test';
import { generateTestUser, gotoAndWaitForHydration, waitForHydration } from '@lenne.tech/ng-base/testing';

import { API_BASE, DEFAULT_FEATURES, FRONTEND_BASE, parseFeatures, resetTestData, type Features } from './helpers/auth-backend';
import { registerUser } from './helpers/sign-in';

const SESSION_CHECK = '**/iam/get-session**';

/** The user in the app's auth-state cookie (`<prefix>-auth-state`), or null without one. */
async function authStateUser(context: BrowserContext): Promise<null | { email?: string }> {
  const state = (await context.cookies(FRONTEND_BASE)).find((cookie) => cookie.name.endsWith('-auth-state'));
  if (!state) {
    return null;
  }
  try {
    return (JSON.parse(decodeURIComponent(state.value)) as { user?: { email?: string } | null }).user ?? null;
  } catch {
    return null;
  }
}

let features: Features = { ...DEFAULT_FEATURES };

test.beforeAll(async ({ request }) => {
  features = parseFeatures(await (await request.get(`${API_BASE}/iam/features`)).json());
});

test.describe('Abmelden during a session check', () => {
  const user = generateTestUser('sign-out-race');

  test.afterAll(async () => {
    await resetTestData(user.email);
  });

  test('a check the API answered before the sign-out does not sign the visitor back in', async ({ context, page }) => {
    await registerUser(page, user, features);

    // Hold the first session check of the next page load: fetched from the API at once, handed to the page on release.
    let release!: () => void;
    const released = new Promise<void>((resolve) => (release = resolve));
    let answered!: (body: string) => void;
    const apiAnswer = new Promise<string>((resolve) => (answered = resolve));
    let holding = false;
    await page.route(SESSION_CHECK, async (route) => {
      if (holding) {
        await route.continue();
        return;
      }
      holding = true;
      const response = await route.fetch();
      const body = await response.text();
      answered(body);
      await released;
      await route.fulfill({ body, response });
    });

    await page.goto('/app');
    expect(await apiAnswer, 'the API answers the held check with the signed-in user').toContain(user.email);
    await waitForHydration(page);

    await page.getByLabel('Abmelden', { exact: true }).click();
    await page.waitForURL(/\/auth\/login/, { timeout: 10_000 });
    await waitForHydration(page);
    expect(await authStateUser(context), 'signed out: no user in the auth-state cookie').toBeNull();

    // Hand the old answer to the page and let the store read it: the answer is complete at `requestfinished`, and one
    // task later the store has applied it or dropped it.
    const delivered = page.waitForEvent('requestfinished', (request) => request.url().includes('/iam/get-session'));
    release();
    await delivered;
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 250)));

    expect(await authStateUser(context), 'the late answer must not put the user back into the cookie').toBeNull();
    await gotoAndWaitForHydration(page, '/auth/login');
    expect(new URL(page.url()).pathname, 'the server must not take the visitor for signed in').toBe('/auth/login');
    await expect(page.locator('input[name$=".email"]')).toBeVisible();
  });
});
