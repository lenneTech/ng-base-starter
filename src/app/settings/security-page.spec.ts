/**
 * Renders the real `/app/settings/security` page with the answers `/iam/features` can give (Nuxt template:
 * `tests/unit/pages/settings-security-features.test.ts`).
 *
 * WHAT IT PINS
 *
 * The page offers two-factor authentication and passkeys only while the API supports them. nest-server 12.11.0+ reports
 * `twoFactor: false` and `passkey: false` when the plugin is off, by default for an API that signs in through providers
 * alone (`emailAndPassword: false`). The endpoints answer 404 there, so a section shown anyway fails on every click
 * ("2FA aktivieren", "Passkey hinzufügen"), and loading the passkey list logs an error on every visit. Only an explicit
 * `false` hides a section: an older API that reports neither field keeps both. With neither factor left, the page says
 * why instead of showing the account card alone.
 *
 * The provider-only case cannot run against a real API in E2E: nobody can sign in there without a real provider round
 * trip. The page with both factors on is walked by `tests/e2e/auth-comprehensive.spec.ts`.
 *
 * And it pins the code by e-mail (nest-server 12.20.1 with `betterAuth.twoFactor.otp`): while `/iam/features` lists `otp`
 * in `twoFactorMethods`, the page offers to turn 2FA on with it, through `auth.twoFactor.enable({ method: 'otp' })`,
 * which ng-base answers by storing the user with 2FA on. Without `totp` in the list (`betterAuth.twoFactor.totp: false`)
 * the authenticator app is not offered. No QR code and no code to confirm; the backup codes appear when the answer
 * carries them.
 *
 * It also pins that the 2FA setup works without scanning: the QR code has a name for screen readers, and the key stands
 * under it as text (`two-factor-setup.ts`), for whoever cannot scan it. Step 4 of `tests/e2e/auth-lifecycle.spec.ts`
 * checks the same against a real API.
 *
 * And a passkey is deleted only after the question that names it: without another way to sign in, the account is locked.
 *
 * HOW
 *
 * `LtAuthService` is a fake with a `features` signal and a recording `passkey.list`; the overlay, toast and error
 * translation are fakes. The real template renders with the real ng-base UI.
 */
import { signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { LtErrorTranslationService, LtToastService } from '@lenne.tech/ng-base';
import { LtAuthService } from '@lenne.tech/ng-base/auth';
import { type LtConfirmOptions, LtOverlayService } from '@lenne.tech/ng-base/ui';

import { SecurityPage } from './security-page';

const USER = { email: 'max@example.com', emailVerified: true, id: 'u1', name: 'Max' };

/** The shape of Better Auth's `totpURI`, with the key the 2FA tests read back. */
const TOTP_URI = 'otpauth://totp/Starter:max%40example.com?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=Starter';

async function settle(fixture: ComponentFixture<unknown>): Promise<void> {
  for (let round = 0; round < 3; round++) {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  }
}

async function renderPage(
  features: Record<string, unknown>,
  enableAnswer: unknown = { data: null, error: null },
  { confirmed = true, passkeys = [] as unknown[], twoFactorEnabled = false } = {},
) {
  const list = vi.fn(async () => ({ data: passkeys, error: null }));
  const deletePasskey = vi.fn(async () => ({ data: null, error: null }));
  const confirm = vi.fn(async (_options: LtConfirmOptions) => confirmed);
  const enable = vi.fn(async () => enableAnswer);
  // The backup-codes dialog closes at once.
  const open = vi.fn(() => ({ closed: Promise.resolve(undefined) }));
  const toasts: { color?: string; description?: string; title?: string }[] = [];
  const verifyTotp = vi.fn(async () => ({ data: { status: true }, error: null }));
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LtAuthService,
        useValue: {
          features: signal(features),
          fetchFeatures: vi.fn(async () => features),
          is2FAEnabled: signal(twoFactorEnabled),
          passkey: { delete: deletePasskey, list },
          registerPasskey: vi.fn(),
          setUser: vi.fn(),
          twoFactor: { disable: vi.fn(), enable, verifyTotp },
          user: signal(USER),
        },
      },
      { provide: LtErrorTranslationService, useValue: { translateError: (message: string) => message } },
      { provide: LtOverlayService, useValue: { confirm, open } },
      { provide: LtToastService, useValue: { show: vi.fn((toast: { color?: string; description?: string; title?: string }) => toasts.push(toast) > 0) } },
    ],
  });
  const fixture = TestBed.createComponent(SecurityPage);
  await settle(fixture);
  const root = fixture.nativeElement as HTMLElement;
  const text = (): string => root.textContent?.replace(/\s+/g, ' ') ?? '';
  const buttons = (): string[] => [...root.querySelectorAll('button')].map((button) => button.textContent?.trim() ?? '');
  return {
    buttons,
    /** Clicks the button with this label. */
    click: async (label: string) => {
      const button = [...root.querySelectorAll<HTMLButtonElement>('button')].find((candidate) => candidate.textContent?.trim() === label);
      if (!button) {
        throw new Error(`button "${label}" missing`);
      }
      button.click();
      await settle(fixture);
    },
    confirm,
    deletePasskey,
    enable,
    /** Confirms the password and submits "2FA aktivieren". */
    enableTwoFactor: async (password: string) => {
      const input = root.querySelector<HTMLInputElement>('input#enable-2fa-password');
      if (!input) {
        throw new Error('password input missing');
      }
      input.value = password;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await settle(fixture);
      root.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
      await settle(fixture);
    },
    /** Confirms the password and turns 2FA on with the submit button of this label. */
    enableWith: async (label: string, password: string) => {
      const input = root.querySelector<HTMLInputElement>('input#enable-2fa-password');
      if (!input) {
        throw new Error('password input missing');
      }
      input.value = password;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await settle(fixture);
      const button = [...root.querySelectorAll<HTMLButtonElement>('button[type="submit"]')].find((candidate) => candidate.textContent?.trim() === label);
      if (!button) {
        throw new Error(`submit button "${label}" missing (buttons: ${buttons().join(', ')})`);
      }
      button.click();
      await settle(fixture);
    },
    /** Types into the input with this id. */
    fill: async (id: string, value: string) => {
      const input = root.querySelector<HTMLInputElement>(`input#${id}`);
      if (!input) {
        throw new Error(`input #${id} missing`);
      }
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await settle(fixture);
    },
    /** The section headings, in order. */
    headings: () => [...root.querySelectorAll('h2')].map((heading) => heading.textContent?.trim()),
    /** The text of the hint above the sections, or null without one. */
    hint: () => root.querySelector('lt-notice')?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
    list,
    open,
    root,
    text,
    toasts,
    verifyTotp,
  };
}

describe('SecurityPage: the sections follow /iam/features', () => {
  it('offers two-factor authentication and passkeys while the API supports both', async () => {
    const page = await renderPage({ emailAndPassword: true, passkey: true, twoFactor: true });

    expect(page.headings()).toEqual(['Zwei-Faktor-Authentifizierung', 'Passkeys', 'Kontoinformationen']);
    expect(page.text()).toContain('2FA aktivieren');
    expect(page.text()).toContain('Passkey hinzufügen');
    expect(page.hint()).toBeNull();
    expect(page.list).toHaveBeenCalledTimes(1);
  });

  it('keeps both sections for an API that reports neither field', async () => {
    const page = await renderPage({});

    expect(page.headings()).toEqual(['Zwei-Faktor-Authentifizierung', 'Passkeys', 'Kontoinformationen']);
    expect(page.list).toHaveBeenCalledTimes(1);
  });

  it('leaves out what the API reports off, and does not ask for passkeys it does not keep', async () => {
    const noPasskeys = await renderPage({ passkey: false, twoFactor: true });
    expect(noPasskeys.headings()).toEqual(['Zwei-Faktor-Authentifizierung', 'Kontoinformationen']);
    expect(noPasskeys.text()).not.toContain('Passkey hinzufügen');
    expect(noPasskeys.list).not.toHaveBeenCalled();
    expect(noPasskeys.hint()).toBeNull();

    TestBed.resetTestingModule();
    const noTwoFactor = await renderPage({ passkey: true, twoFactor: false });
    expect(noTwoFactor.headings()).toEqual(['Passkeys', 'Kontoinformationen']);
    expect(noTwoFactor.text()).not.toContain('2FA aktivieren');
    expect(noTwoFactor.hint()).toBeNull();
  });

  it('says where the factors live when the API signs in through providers alone', async () => {
    // nest-server 12.11.0+ with `betterAuth.emailAndPassword.enabled: false`.
    const page = await renderPage({ emailAndPassword: false, passkey: false, socialProviders: ['github'], twoFactor: false });

    expect(page.headings()).toEqual(['Kontoinformationen']);
    expect(page.text()).not.toContain('2FA aktivieren');
    expect(page.text()).not.toContain('Passkey hinzufügen');
    expect(page.hint()).toContain('Keine weiteren Anmeldefaktoren');
    expect(page.hint()).toContain('in deinem Konto bei diesem Anbieter');
    expect(page.list).not.toHaveBeenCalled();
  });

  it('says the factors are not set up when an API with a password has both off', async () => {
    const page = await renderPage({ emailAndPassword: true, passkey: false, twoFactor: false });

    expect(page.headings()).toEqual(['Kontoinformationen']);
    expect(page.hint()).toContain('Zwei-Faktor-Authentifizierung und Passkeys sind für diese Anwendung nicht eingerichtet.');
  });
});

describe('SecurityPage: the 2FA setup works without scanning the QR code', () => {
  const enabled = { data: { backupCodes: ['abc-123'], method: 'totp', totpURI: TOTP_URI }, error: null };

  it('names the QR code for screen readers and shows its key as text', async () => {
    const page = await renderPage({ twoFactor: true }, enabled);
    expect(page.root.querySelector('code')).toBeNull();

    await page.enableTwoFactor('Passwort123!');

    expect(page.enable).toHaveBeenCalledWith({ password: 'Passwort123!' });
    // By its name: every `ng-icon` on the page carries `role="img"` as well.
    const qr = page.root.querySelector('[aria-label="QR-Code für die Authenticator-App"]');
    expect(qr?.getAttribute('role')).toBe('img');
    expect(qr?.querySelector('svg')).not.toBeNull();
    expect(page.text()).toContain('Scannen nicht möglich?');
    expect(page.root.querySelector('code')?.textContent?.trim()).toBe('JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP');
  });

  it('takes the key away with the QR code when the setup is cancelled', async () => {
    const page = await renderPage({ twoFactor: true }, enabled);
    await page.enableTwoFactor('Passwort123!');
    expect(page.root.querySelector('code')).not.toBeNull();

    await page.click('Abbrechen');

    expect(page.root.querySelector('[aria-label="QR-Code für die Authenticator-App"]')).toBeNull();
    expect(page.root.querySelector('code')).toBeNull();
    expect(page.text()).not.toContain('Scannen nicht möglich?');
  });

  it('brings the password form back empty and without an error after cancelling', async () => {
    // The submit marks the field touched; clearing only its value brought the form back with "Passwort ist erforderlich"
    // under an empty field nobody had typed into yet.
    const page = await renderPage({ twoFactor: true }, enabled);
    await page.enableTwoFactor('Passwort123!');

    await page.click('Abbrechen');

    expect(page.root.querySelector<HTMLInputElement>('input#enable-2fa-password')?.value).toBe('');
    expect(page.text()).not.toContain('Passwort ist erforderlich');
  });

  it('shows the code field without an error when the setup opens again after a verification', async () => {
    // Submitting "Verifizieren" marks the code field touched; emptying only its value brought the next setup (after
    // switching 2FA off again in the same visit) up with "Code ist erforderlich" under a field nobody had typed into.
    const page = await renderPage({ twoFactor: true }, enabled);
    await page.enableTwoFactor('Passwort123!');
    await page.fill('totp-code', '123456');
    await page.click('Verifizieren');
    expect(page.verifyTotp).toHaveBeenCalledWith({ code: '123456' });

    // The fake keeps `is2FAEnabled` false, so the enable form is back as it is after "2FA deaktivieren".
    await page.enableTwoFactor('Passwort123!');

    expect(page.root.querySelector<HTMLInputElement>('input#totp-code')?.value).toBe('');
    expect(page.text()).not.toContain('Code ist erforderlich');
  });
});

describe('SecurityPage: the form to switch 2FA off', () => {
  it('opens without the error of an earlier attempt that was cancelled', async () => {
    const page = await renderPage({ twoFactor: true }, undefined, { twoFactorEnabled: true });
    await page.click('2FA deaktivieren');
    await page.click('2FA deaktivieren');
    expect(page.text()).toContain('Passwort ist erforderlich');

    await page.click('Abbrechen');
    await page.click('2FA deaktivieren');

    expect(page.root.querySelector<HTMLInputElement>('input#disable-2fa-password')?.value).toBe('');
    expect(page.text()).not.toContain('Passwort ist erforderlich');
  });
});

describe('SecurityPage: turning 2FA on with the code by e-mail', () => {
  const totpEnabled = { data: { backupCodes: ['abc-123'], method: 'totp', totpURI: TOTP_URI }, error: null };
  const qrCode = (root: HTMLElement) => root.querySelector('[aria-label="QR-Code für die Authenticator-App"]');

  it('offers both ways while the API lists both', async () => {
    const page = await renderPage({ twoFactor: true, twoFactorMethods: ['otp', 'totp'] });

    expect(page.buttons()).toContain('Mit Authenticator-App aktivieren');
    expect(page.buttons()).toContain('Per E-Mail-Code aktivieren');
    expect(page.buttons()).not.toContain('2FA aktivieren');
    expect(page.text()).toContain('Den Code bei der Anmeldung bekommst du aus einer Authenticator-App oder jedes Mal per E-Mail.');
  });

  it.each([
    ['lists the authenticator app alone', { twoFactor: true, twoFactorMethods: ['totp'] }],
    ['reports no list (before 12.20.1)', { twoFactor: true }],
  ])('keeps the single "2FA aktivieren" for the authenticator app while the API %s', async (_label, features) => {
    const page = await renderPage(features);

    expect(page.buttons()).toContain('2FA aktivieren');
    expect(page.buttons()).not.toContain('Per E-Mail-Code aktivieren');
    expect(page.text()).not.toContain('per E-Mail');
  });

  it('turns 2FA on with method otp, without a QR code or a code to confirm', async () => {
    const page = await renderPage({ twoFactor: true, twoFactorMethods: ['otp', 'totp'] }, { data: { method: 'otp' }, error: null });

    await page.enableWith('Per E-Mail-Code aktivieren', 'Passwort123!');

    expect(page.enable).toHaveBeenCalledWith({ method: 'otp', password: 'Passwort123!' });
    expect(qrCode(page.root)).toBeNull();
    expect(page.root.querySelector('input#totp-code')).toBeNull();
    expect(page.open).not.toHaveBeenCalled();
    expect(page.toasts.at(-1)).toEqual({
      color: 'success',
      description: 'Ab jetzt schicken wir dir bei jeder Anmeldung einen Code an deine E-Mail-Adresse.',
      title: '2FA aktiviert',
    });
    expect(page.root.querySelector<HTMLInputElement>('input#enable-2fa-password')?.value).toBe('');
  });

  it('shows the backup codes when the answer carries them', async () => {
    const page = await renderPage({ twoFactor: true, twoFactorMethods: ['otp'] }, { data: { backupCodes: ['abc-123', 'def-456'], method: 'otp' }, error: null });

    await page.enableWith('2FA aktivieren', 'Passwort123!');

    expect(page.open).toHaveBeenCalledWith(expect.anything(), { data: { initialCodes: ['abc-123', 'def-456'] } });
  });

  it('still sets up the authenticator app from its own button', async () => {
    const page = await renderPage({ twoFactor: true, twoFactorMethods: ['otp', 'totp'] }, totpEnabled);

    await page.enableWith('Mit Authenticator-App aktivieren', 'Passwort123!');

    expect(page.enable).toHaveBeenCalledWith({ password: 'Passwort123!' });
    expect(qrCode(page.root)).not.toBeNull();
  });

  it('offers the e-mail code alone, without the authenticator app, while the API lists only otp', async () => {
    // `betterAuth.twoFactor.totp: false`: enable without `method` is refused there.
    const page = await renderPage({ twoFactor: true, twoFactorMethods: ['otp'] }, { data: { method: 'otp' }, error: null });

    expect(page.buttons()).toContain('2FA aktivieren');
    expect(page.buttons()).not.toContain('Mit Authenticator-App aktivieren');
    expect(page.text()).toContain('Bei jeder Anmeldung schicken wir dir einen Code per E-Mail.');
    expect(page.text()).not.toContain('Authenticator');

    await page.enableWith('2FA aktivieren', 'Passwort123!');

    expect(page.enable).toHaveBeenCalledWith({ method: 'otp', password: 'Passwort123!' });
  });

  it.each([
    ['refuses', { data: null, error: { code: 'INVALID_PASSWORD', message: 'Invalid password', status: 400 } }],
    ['answers without the method', { data: { status: true }, error: null }],
  ])('shows German text when the API %s', async (_label, answer) => {
    const page = await renderPage({ twoFactor: true, twoFactorMethods: ['otp'] }, answer);

    await page.enableWith('2FA aktivieren', 'falsch');

    expect(page.toasts.at(-1)).toEqual({ color: 'error', description: '2FA konnte nicht aktiviert werden', title: 'Fehler' });
  });
});

describe('SecurityPage: deleting a passkey', () => {
  const FEATURES = { emailAndPassword: true, passkey: true, twoFactor: true };
  const PASSKEYS = [{ createdAt: '2026-12-01T10:00:00.000Z', id: 'pk1', name: 'MacBook' }];

  it('asks first, names the passkey and marks the question as destructive', async () => {
    const page = await renderPage(FEATURES, undefined, { confirmed: false, passkeys: PASSKEYS });
    await page.click('Löschen');
    expect(page.confirm).toHaveBeenCalledTimes(1);
    expect(page.confirm.mock.calls[0]?.[0]).toMatchObject({ confirmLabel: 'Löschen', destructive: true, title: 'Passkey löschen?' });
    expect(page.confirm.mock.calls[0]?.[0].description).toContain('„MacBook“');
    expect(page.deletePasskey).not.toHaveBeenCalled();
  });

  it('deletes after the confirmation', async () => {
    const page = await renderPage(FEATURES, undefined, { passkeys: PASSKEYS });
    await page.click('Löschen');
    expect(page.deletePasskey).toHaveBeenCalledExactlyOnceWith('pk1');
  });
});
