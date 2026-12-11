/**
 * The session cookie is the default transport, the JWT the API's opt-in (ng-base 22.3.0, as nuxt-extensions 4.1.0).
 *
 * Against an API that reports `jwt: false` in `GET /iam/features` the app signs in through the httpOnly session cookie
 * alone: no `GET /iam/token` after the sign-in, no token cookie a page script could read, and a `lt-jwt-token` left over
 * from before is deleted on the next visit while the visitor stays signed in. From nest-server 12.16.0 an API on the
 * session cookie reports `jwt: false` by default (`betterAuth.jwt` follows `!cookies`). The e2e-auth job runs this spec
 * in the cookie suite against the API as nest-server-starter ships it, with `E2E_SESSION_CASE=no-jwt`, which makes it
 * fail instead of skipping when that API reports JWT on.
 *
 * Skipped otherwise against an API that reports JWT on: that is the opt-in, which the e2e-auth job runs in steps of
 * their own (JWT next to the cookie, and the JWT mode).
 */
import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';
import { generateTestUser, gotoAndWaitForHydration } from '@lenne.tech/ng-base/testing';

import { API_BASE, DEFAULT_FEATURES, FRONTEND_BASE, parseFeatures, resetTestData, type Features } from './helpers/auth-backend';
import { registerUser } from './helpers/sign-in';

/** A JWT-shaped value nobody signed: enough for the app to take it for a stored token. */
const STALE_JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJzdGFsZSJ9.c3RhbGUtc2lnbmF0dXJl';

/** The app's auth state (`<prefix>-auth-state`): its mode and user, or nulls without a readable cookie. */
async function authState(context: BrowserContext): Promise<{ authMode: null | string; email: null | string }> {
  const state = (await context.cookies(FRONTEND_BASE)).find((cookie) => cookie.name.endsWith('-auth-state'));
  try {
    const parsed = JSON.parse(decodeURIComponent(state?.value ?? '')) as { authMode?: string; user?: { email?: string } | null };
    return { authMode: parsed.authMode ?? null, email: parsed.user?.email ?? null };
  } catch {
    return { authMode: null, email: null };
  }
}

/** Every token cookie the app could read (`lt-jwt-token`, `<prefix>-jwt-token`). */
async function tokenCookies(context: BrowserContext): Promise<string[]> {
  return (await context.cookies(FRONTEND_BASE)).filter((cookie) => cookie.name.endsWith('jwt-token')).map((cookie) => cookie.name);
}

/** The token cookie's name as ng-base derives it from the runtime config the server wrote into the page. */
async function tokenCookieName(page: Page): Promise<string> {
  return page.evaluate(() => {
    type PublicConfig = { cookiePrefix?: unknown; lt?: { auth?: { cookieNames?: { token?: string } } } };
    let config: PublicConfig | null = null;
    try {
      config = JSON.parse(document.getElementById('ng-runtime-config')?.textContent ?? 'null') as PublicConfig | null;
    } catch {
      config = null;
    }
    const configured = config?.lt?.auth?.cookieNames?.token;
    if (configured && configured !== 'lt-jwt-token') return configured;
    const prefix = typeof config?.cookiePrefix === 'string' ? config.cookiePrefix.trim().replace(/[^A-Za-z0-9._-]/g, '') : '';
    return prefix ? `${prefix}-jwt-token` : 'lt-jwt-token';
  });
}

let features: Features = { ...DEFAULT_FEATURES };

test.beforeAll(async ({ request }) => {
  features = parseFeatures(await (await request.get(`${API_BASE}/iam/features`)).json());
});

test.describe('Session cookie by default', () => {
  const user = generateTestUser('cookie-default');

  test.afterAll(async () => {
    await resetTestData(user.email);
  });

  test('without JWT on the API the app asks no token, keeps none, and drops a stale one', async ({ context, page }) => {
    if (process.env['E2E_SESSION_CASE'] === 'no-jwt') {
      expect(features.jwt, 'E2E_SESSION_CASE=no-jwt, but /iam/features reports JWT on').toBe(false);
    }
    test.skip(features.jwt !== false, 'the API reports JWT on: the opt-in, covered by its own e2e-auth steps');

    const tokenRequests: string[] = [];
    page.on('request', (request) => {
      if (/\/iam\/token(\?|$)/.test(new URL(request.url()).pathname + new URL(request.url()).search)) {
        tokenRequests.push(request.url());
      }
    });

    await registerUser(page, user, features);
    await page.waitForLoadState('networkidle');
    expect(tokenRequests, 'no GET /iam/token when the API reports jwt: false').toEqual([]);
    expect(await tokenCookies(context), 'no token cookie a page script could read').toEqual([]);
    expect(await authState(context), 'signed in through the session cookie').toEqual({ authMode: 'cookie', email: user.email });

    // A token cookie from a time the API still handed out JWTs, as a returning visitor brings it along.
    const name = await tokenCookieName(page);
    await context.addCookies([{ name, url: FRONTEND_BASE, value: STALE_JWT }]);
    await gotoAndWaitForHydration(page, '/app');

    await expect.poll(() => tokenCookies(context), { message: 'the stale token cookie is deleted', timeout: 10_000 }).toEqual([]);
    expect(await authState(context), 'still signed in, through the session cookie').toEqual({ authMode: 'cookie', email: user.email });
    expect(new URL(page.url()).pathname, 'no detour through the sign-in').toBe('/app');
    expect(tokenRequests, 'still no GET /iam/token').toEqual([]);
  });
});
