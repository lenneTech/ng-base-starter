/**
 * Text typed into the form on /app/settings/ai-prompts is not lost without a question, in the real app: a link, the
 * back button and signing out ask first. What the form itself does with the answers is pinned by
 * `src/app/settings/ai-prompts-page.spec.ts`; here it is the route's guard, the router option for the browser history
 * and the order "ask, then end the session".
 *
 * Needs the API's AI module, like `ai-prompts-include-disabled.spec.ts`; see `docs/e2e-auth.md`.
 */
import { expect, type Page, test } from '@playwright/test';
import { fillInput, generateTestUser, gotoAndWaitForHydration } from '@lenne.tech/ng-base/testing';

import { API_BASE, DEFAULT_FEATURES, type Features, FRONTEND_BASE, parseFeatures, resetTestData } from './helpers/auth-backend';
import { registerUser } from './helpers/sign-in';

const PROMPTS_URL = /\/app\/settings\/ai-prompts$/;

const question = (page: Page) => page.getByRole('alertdialog', { name: 'Ungespeicherte Änderungen' });
const content = (page: Page) => page.locator('[data-test="prompt-content"]');

async function answer(page: Page, label: string): Promise<void> {
  await question(page).getByRole('button', { exact: true, name: label }).click();
  await expect(question(page)).toHaveCount(0);
}

let ready = false;
let aiEnabled = false;
let features: Features = { ...DEFAULT_FEATURES };

test.beforeAll(async ({ request }) => {
  try {
    ready = (await request.get(`${API_BASE}/`)).ok() && (await request.get(`${FRONTEND_BASE}/`)).ok();
  } catch {
    ready = false;
  }
  if (!ready) {
    console.error(`AI prompts E2E needs the API (${API_BASE}) and the app (${FRONTEND_BASE}) running — see docs/e2e-auth.md`);
    return;
  }
  const featuresResponse = await request.get(`${API_BASE}/iam/features`);
  expect(featuresResponse.ok(), `GET ${API_BASE}/iam/features failed with ${featuresResponse.status()}`).toBeTruthy();
  features = parseFeatures(await featuresResponse.json());
  aiEnabled = (await request.get(`${API_BASE}/ai/status`)).ok();
});

test.describe('AI prompts: unsaved input is asked about', () => {
  const user = generateTestUser('ai-prompts-unsaved');

  test.afterAll(async () => {
    try {
      await resetTestData(user.email);
    } catch (error) {
      console.error(`  Cleanup failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  });

  test('a link, the back button and signing out ask before the input is lost', async ({ page }) => {
    test.skip(!ready, 'Servers not running');
    if (process.env['NSC__AI__ENCRYPTION_SECRET']) {
      expect(aiEnabled, `GET ${API_BASE}/ai/status does not answer 200 although this run sets NSC__AI__ENCRYPTION_SECRET`).toBe(true);
    }
    test.skip(!aiEnabled, 'The API runs without its AI module');

    await resetTestData(user.email);
    await registerUser(page, user, features);
    await gotoAndWaitForHydration(page, '/app/settings/ai');
    const settingsLink = page.getByRole('link', { exact: true, name: 'KI-Einstellungen' });
    const promptsLink = page.getByRole('link', { exact: true, name: 'KI-Vorlagen' });

    await test.step('an untouched form does not ask', async () => {
      await promptsLink.click();
      await expect(page).toHaveURL(PROMPTS_URL);
      await settingsLink.click();
      await expect(page).toHaveURL(/\/app\/settings\/ai$/);
      await promptsLink.click();
      await expect(page).toHaveURL(PROMPTS_URL);
    });

    await test.step('link: "stay" keeps page and input', async () => {
      await fillInput(page, '[data-test="prompt-content"]', 'Noch nicht gespeichert');
      await settingsLink.click();
      await answer(page, 'Auf der Seite bleiben');
      await expect(page).toHaveURL(PROMPTS_URL);
      await expect(content(page)).toHaveValue('Noch nicht gespeichert');
    });

    await test.step('back button: "stay" keeps the history, "discard" goes back one page', async () => {
      await page.goBack();
      await answer(page, 'Auf der Seite bleiben');
      await expect(page).toHaveURL(PROMPTS_URL);
      await expect(content(page)).toHaveValue('Noch nicht gespeichert');
      await page.goBack();
      await answer(page, 'Verwerfen');
      await expect(page).toHaveURL(/\/app\/settings\/ai$/);
    });

    await test.step('signing out: "stay" keeps the session, "save" stores the prompt before it ends', async () => {
      await promptsLink.click();
      const name = `E2E Abmelden ${user.email.split('@')[0]}`;
      await fillInput(page, '[data-test="prompt-name"]', name);
      await fillInput(page, '[data-test="prompt-content"]', 'Beim Abmelden gespeichert');
      const signOut = page.getByRole('button', { exact: true, name: 'Abmelden' });
      await signOut.click();
      await answer(page, 'Auf der Seite bleiben');
      await expect(page).toHaveURL(PROMPTS_URL);
      await expect(signOut).toBeVisible();

      await signOut.click();
      const [saved] = await Promise.all([
        page.waitForResponse((response) => response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/ai/prompts')),
        question(page).getByRole('button', { exact: true, name: 'Speichern' }).click(),
      ]);
      expect(saved.ok(), `POST ${saved.url()} failed with ${saved.status()}`).toBeTruthy();
      await expect(page).toHaveURL(/\/auth\/login/);
      await expect(question(page)).toHaveCount(0);
    });
  });
});
