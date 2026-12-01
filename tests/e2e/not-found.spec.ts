/**
 * An unknown path answers 404 with the German error page, and a redirect whose target is unknown stays a redirect.
 *
 * `NotFoundPage` sets the response status to 404 through `RESPONSE_INIT`. It did so also when it rendered as the target
 * of a redirect: a signed-in visitor on `/auth/login?redirect=/app/<unknown>` is sent on by `guestGuard`, and the server
 * answered the login URL with status 404 AND a `Location` header. A browser does not follow a 404, so it showed its own
 * empty error page instead of the 404 page (the production build; the dev server answered 500, "Invalid redirect status
 * code: 404", because Angular checks the redirect status only in dev mode). Now the redirect keeps its 3xx, and the
 * unknown target answers 404 itself. A path with `//` keeps its 404 too: the page reads the request the way the router
 * does, which stops at `//`.
 *
 * Signed in means what the guards read: the app's auth-state cookie (UI gate only; no API session is needed for the
 * server render of a guard decision).
 */
import { expect, test } from '@playwright/test';
import { waitForHydration } from '@lenne.tech/ng-base/testing';

import { FRONTEND_BASE } from './helpers/auth-backend';

/** The auth-state cookie the guards read, named as ng-base names it (`<NG_PUBLIC_COOKIE_PREFIX>-auth-state`). */
function authStateCookie() {
  const prefix = process.env['NG_PUBLIC_COOKIE_PREFIX']?.trim();
  const state = { authMode: 'cookie', user: { email: 'not-found-guest@test.com', emailVerified: true, id: 'not-found-guest', name: 'Test Not Found', roles: [] } };
  return { name: prefix ? `${prefix}-auth-state` : 'lt-auth-state', url: FRONTEND_BASE, value: encodeURIComponent(JSON.stringify(state)) };
}

test.describe('Unknown paths', () => {
  test('answer 404 with the error page', async ({ page }) => {
    const response = await page.goto('/gibt-es-nicht');
    expect(response?.status()).toBe(404);
    await waitForHydration(page);
    await expect(page.getByRole('heading', { name: 'Seite nicht gefunden', level: 1 })).toBeVisible();
  });

  test('answer 404 also with a double slash in the path', async ({ page }) => {
    const response = await page.goto('/x//gibt-es-nicht');
    expect(response?.status()).toBe(404);
  });

  test('a redirect to an unknown page stays a redirect, and the page answers 404', async ({ page }) => {
    await page.context().addCookies([authStateCookie()]);

    const response = await page.goto('/auth/login?redirect=%2Fapp%2Fgibt-es-nicht');

    // The login URL is answered with a redirect (not with 404 plus a Location header, which a browser does not follow).
    const redirected = response?.request().redirectedFrom();
    expect(redirected, 'the login URL should redirect').toBeTruthy();
    expect((await redirected?.response())?.status()).toBe(302);
    // The target answers 404 itself and shows the error page.
    expect(new URL(response!.url()).pathname).toBe('/app/gibt-es-nicht');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'Seite nicht gefunden', level: 1 })).toBeVisible();
  });
});
