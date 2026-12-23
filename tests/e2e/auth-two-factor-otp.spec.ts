/**
 * Auth E2E: the second factor by e-mail (nest-server 12.20.1+ with `betterAuth.twoFactor.otp`). Nuxt template:
 * `tests/e2e/auth-two-factor-otp.spec.ts`.
 *
 * Runs only against an API that lists `otp` in the `twoFactorMethods` of `GET /iam/features`, for example one started
 * with `NSC__BETTER_AUTH__TWO_FACTOR__OTP__ENABLED=true`, and skips otherwise. The codes come from the API log
 * (`[TWO-FACTOR CODE] … Code: <code>`, printed by a local API without SMTP; `NEST_SERVER_LOG` names the file, see
 * `docs/e2e-auth.md`).
 *
 * What it walks: a user turns 2FA on with the code by e-mail on `/app/settings/security`, signs out, signs in, has the
 * code sent on `/auth/2fa`, reloads the page as a phone does with a dropped tab, is refused with a wrong code and signed in with the right one. A user with an authenticator
 * app is not offered the e-mail code (nest-server sends them none). The page logic for every answer is pinned in
 * `src/app/auth/two-factor-page.spec.ts` and `src/app/settings/security-page.spec.ts`.
 */

import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { extractTOTPSecret, fillInput, generateTestUser, generateTOTP, gotoAndWaitForHydration, waitForHydration, waitForURLAndHydration } from '@lenne.tech/ng-base/testing';

import {
  API_BASE,
  DEFAULT_FEATURES,
  FRONTEND_BASE,
  findTwoFactorCodes,
  parseFeatures,
  readServerLog,
  resetTestData,
  waitForTwoFactorCode,
  type Features,
} from './helpers/auth-backend';
import { runLog } from './helpers/run-log';
import { registerUser } from './helpers/sign-in';

let features: Features = { ...DEFAULT_FEATURES };
let ready = false;

/** Why the suite does not run, or `null` when it does. */
function skipReason(): null | string {
  if (!ready) {
    return 'Servers not running';
  }
  if (!features.twoFactor || !features.emailAndPassword) {
    return 'The API offers no two-factor sign-in with a password';
  }
  if (!features.twoFactorMethods.includes('otp')) {
    return 'The API sends no sign-in codes by e-mail (NSC__BETTER_AUTH__TWO_FACTOR__OTP__ENABLED)';
  }
  return null;
}

/** Signs in with e-mail and password; the second factor follows on `/auth/2fa`. */
async function startSignIn(page: Page, email: string, password: string): Promise<void> {
  await gotoAndWaitForHydration(page, '/auth/login');
  await page.locator('input[name$=".email"]').waitFor({ state: 'visible', timeout: 10000 });
  await fillInput(page, 'input[name$=".email"]', email);
  await fillInput(page, 'input[name$=".password"]', password);
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await waitForURLAndHydration(page, /\/auth\/2fa/, { timeout: 10000 });
}

async function logout(page: Page): Promise<void> {
  const logoutButton = page.getByLabel('Abmelden', { exact: true });
  await logoutButton.waitFor({ state: 'visible', timeout: 5000 });
  await logoutButton.click();
  await page.waitForURL(/\/auth\/login/, { timeout: 5000 });
  await waitForHydration(page);
}

test.beforeAll(async ({ request }) => {
  try {
    ready = (await request.get(`${API_BASE}/`)).ok() && (await request.get(`${FRONTEND_BASE}/`)).ok();
  } catch {
    ready = false;
  }
  if (!ready) {
    return;
  }
  const featuresResponse = await request.get(`${API_BASE}/iam/features`);
  expect(featuresResponse.ok(), `GET ${API_BASE}/iam/features failed with ${featuresResponse.status()}`).toBeTruthy();
  features = parseFeatures(await featuresResponse.json());
});

test.describe.serial('Sign-in with a code by e-mail', () => {
  const testUser = generateTestUser('2fa-otp');

  test.afterAll(async () => {
    await resetTestData(testUser.email);
  });

  test('turns 2FA on with the code by e-mail', async ({ page }) => {
    const reason = skipReason();
    test.skip(reason !== null, reason ?? '');

    await registerUser(page, testUser, features);
    await gotoAndWaitForHydration(page, '/app/settings/security');

    // With the authenticator app on the API as well, the page offers both ways; without it, one button.
    const label = features.twoFactorMethods.includes('totp') ? 'Per E-Mail-Code aktivieren' : '2FA aktivieren';
    const enableButton = page.getByRole('button', { name: label });
    await enableButton.waitFor({ state: 'visible', timeout: 10000 });
    await fillInput(page, 'input#enable-2fa-password', testUser.password);

    const answer = page.waitForResponse((response) => response.url().includes('/two-factor/enable'), { timeout: 10000 });
    await enableButton.click();
    const body = (await (await answer).json()) as { backupCodes?: unknown; data?: { backupCodes?: unknown; method?: unknown }; method?: unknown };
    expect(body.method ?? body.data?.method, 'two-factor/enable should answer method otp').toBe('otp');

    // On at once, without a QR code or a code to confirm. Backup codes, where the API writes them, appear as after the
    // authenticator app's setup; either way the focus lands on the 2FA section, whose form is gone.
    const backupCodes = body.backupCodes ?? body.data?.backupCodes;
    if (Array.isArray(backupCodes) && backupCodes.length > 0) {
      await expect(page.getByRole('dialog', { name: 'Backup-Codes' })).toBeVisible({ timeout: 10000 });
      await page.keyboard.press('Escape');
    } else {
      await expect(page.getByRole('dialog', { name: 'Backup-Codes' })).toHaveCount(0);
    }
    await expect(page.getByText('2FA ist aktiviert')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#two-factor-title')).toBeFocused();
    await expect(page.getByRole('img', { name: 'QR-Code für die Authenticator-App' })).toHaveCount(0);
    runLog('  2FA by e-mail code switched on');

    await logout(page);
  });

  test('signs in with the code from the mail, after a wrong one', async ({ page }) => {
    const reason = skipReason();
    test.skip(reason !== null, reason ?? '');

    await startSignIn(page, testUser.email, testUser.password);

    // Nothing is mailed before the user asks, and this user has no authenticator app to switch to
    const sendButton = page.getByRole('button', { name: 'Code per E-Mail senden' });
    await expect(sendButton).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('button', { name: 'Authenticator-Code verwenden' })).toHaveCount(0);
    await expect(page.locator('#two-factor-code')).toHaveCount(0);

    // A reload keeps the factor the sign-in named, before a code is requested ...
    await page.reload();
    await waitForHydration(page);
    await expect(sendButton).toBeVisible({ timeout: 10000 });

    const known = findTwoFactorCodes(readServerLog(), testUser.email).length;
    await sendButton.click();
    const code = await waitForTwoFactorCode(testUser.email, known);
    expect(code, 'Two-factor code not found in server logs').not.toBeNull();
    if (!code) {
      return;
    }

    // The button that sent the code is gone; the focus waits in the field for the code
    const codeField = page.locator('#two-factor-code');
    await expect(codeField).toBeFocused({ timeout: 10000 });

    // ... and after it: the page still asks for the mailed code, and mails no second one that would replace it
    await page.reload();
    await waitForHydration(page);
    await expect(page.getByLabel('E-Mail-Code', { exact: true })).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('Gib den Code aus der E-Mail ein')).toBeVisible();
    expect(findTwoFactorCodes(readServerLog(), testUser.email)).toHaveLength(known + 1);

    // A wrong code first: refused, the page stays. `fill`, not `fillInput`: the second entry replaces the first, as a
    // user corrects a typo.
    const wrong = code.startsWith('0') ? `1${code.slice(1)}` : `0${code.slice(1)}`;
    await codeField.fill(wrong);
    await page.getByRole('button', { name: 'Verifizieren' }).click();
    await expect(page.getByText('Code ungültig')).toBeVisible({ timeout: 10000 });
    await expect(page).toHaveURL(/\/auth\/2fa/);

    await codeField.fill(code);
    await page.getByRole('button', { name: 'Verifizieren' }).click();
    await waitForURLAndHydration(page, /\/app/, { timeout: 15000 });
    runLog('  Signed in with the e-mail code');
  });
});

test.describe.serial('A user with an authenticator app', () => {
  const testUser = generateTestUser('2fa-otp-totp');

  test.afterAll(async () => {
    await resetTestData(testUser.email);
  });

  test('is not offered the code by e-mail', async ({ page }) => {
    const reason = skipReason();
    test.skip(reason !== null, reason ?? '');
    test.skip(!features.twoFactorMethods.includes('totp'), 'The API offers no authenticator app (betterAuth.twoFactor.totp: false)');

    await registerUser(page, testUser, features);
    await gotoAndWaitForHydration(page, '/app/settings/security');

    const enableButton = page.getByRole('button', { name: 'Mit Authenticator-App aktivieren' });
    await enableButton.waitFor({ state: 'visible', timeout: 10000 });
    await fillInput(page, 'input#enable-2fa-password', testUser.password);
    const answer = page.waitForResponse((response) => response.url().includes('/two-factor/enable') && response.status() === 200, { timeout: 10000 });
    await enableButton.click();
    const body = (await (await answer).json()) as { data?: { totpURI?: string }; totpURI?: string };
    const secret = extractTOTPSecret(body.totpURI ?? body.data?.totpURI ?? '');
    expect(secret, 'TOTP secret should be extractable from the answer').not.toBeNull();
    if (!secret) {
      return;
    }

    await fillInput(page, 'input#totp-code', generateTOTP(secret));
    await page.getByRole('button', { name: 'Verifizieren' }).click();
    await expect(page.getByRole('dialog', { name: 'Backup-Codes' })).toBeVisible({ timeout: 10000 });
    await page.keyboard.press('Escape');
    await expect(page.getByText('2FA ist aktiviert')).toBeVisible({ timeout: 5000 });
    await logout(page);

    // The sign-in names `totp` alone for this user: the page asks for the app's code and offers no mail
    await startSignIn(page, testUser.email, testUser.password);
    await expect(page.getByText('Gib den 6-stelligen Code aus deiner Authenticator-App ein')).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('button', { name: 'Code per E-Mail senden' })).toHaveCount(0);
  });
});
