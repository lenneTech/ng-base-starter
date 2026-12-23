/**
 * `/auth/2fa`: what the page says when the second factor is refused (the Nuxt template's `pages/auth/2fa.vue`,
 * nuxt-base-starter #38).
 *
 * Better Auth refuses a second factor for reasons other than a wrong code: an expired challenge
 * (`INVALID_TWO_FACTOR_COOKIE`), too many attempts on one challenge (`TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE`) and a
 * temporarily locked account (`ACCOUNT_TEMPORARILY_LOCKED`). They carry no `#…_0000:` code to translate, so the page
 * used to show each as "Code ungültig", and the user retried a code that could never work. A spent challenge sends the
 * user back to the sign-in (with the deep link), a lock asks them to wait.
 *
 * And it pins the code by e-mail (nest-server 12.20.1 with `betterAuth.twoFactor.otp`): the page offers it only while
 * the sign-in answer named `otp` for this user (`LtAuthService.twoFactorMethods()`), never from what the API offers at
 * all, because a user with an authenticator app gets no mail. It sends the code on a click and finishes the sign-in
 * with `twoFactor.verifyOtp`. For a code by e-mail, too many attempts and an expired code mean "send a new code", not
 * "sign in again" as for the authenticator app: verify-otp counts per code (Nuxt: `tests/unit/pages/auth-2fa.test.ts`).
 */
import { signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { LtErrorTranslationService, LtToastService, type LtToastOptions } from '@lenne.tech/ng-base';
import { type LtAuthResponse, LtAuthService } from '@lenne.tech/ng-base/auth';

import { SIGNED_OUT_KEY, SILENT_ATTEMPTED_KEY } from './social-sign-in-marks';
import { recallTwoFactor, twoFactorState } from './two-factor-memory';
import { TwoFactorPage } from './two-factor-page';

async function settle(fixture: ComponentFixture<unknown>): Promise<void> {
  for (let round = 0; round < 3; round++) {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  }
}

interface MountOptions {
  /** `auth.features()['twoFactorMethods']`: what the API offers at all; left out like an API before 12.20.1. */
  apiMethods?: string[];
  /** `auth.twoFactorMethods()`: what the sign-in answer named for this user. */
  methods?: string[];
  redirect?: string;
  /** What `twoFactor.sendOtp()` answers. */
  sendAnswer?: LtAuthResponse<{ status: boolean }>;
}

async function mountPage(answer: LtAuthResponse = { data: { user: { email: 'max@example.com', id: 'u1' } }, error: null }, options: MountOptions = {}) {
  const { apiMethods, methods = ['totp'], redirect, sendAnswer = { data: { status: true }, error: null } } = options;
  const toasts: LtToastOptions[] = [];
  const verifyTotp = vi.fn(async () => answer);
  const verifyOtp = vi.fn(async () => answer);
  const verifyBackupCode = vi.fn(async () => answer);
  const sendOtp = vi.fn(async () => sendAnswer);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      {
        provide: LtAuthService,
        useValue: {
          features: signal(apiMethods ? { twoFactorMethods: apiMethods } : {}),
          ensureFeatures: vi.fn(async () => ({})),
          twoFactor: { sendOtp, verifyBackupCode, verifyOtp, verifyTotp },
          twoFactorMethods: signal(methods),
        },
      },
      { provide: LtErrorTranslationService, useValue: { translateError: (message: string) => `übersetzt: ${message}` } },
      { provide: LtToastService, useValue: { show: (options: LtToastOptions) => toasts.push(options) } },
    ],
  });
  const router = TestBed.inject(Router);
  const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
  const navigateByUrl = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
  const fixture = TestBed.createComponent(TwoFactorPage);
  if (redirect) {
    fixture.componentRef.setInput('redirect', redirect);
  }
  await settle(fixture);

  const root = fixture.nativeElement as HTMLElement;
  const buttons = (): string[] => [...root.querySelectorAll('button')].map((button) => button.textContent?.trim() ?? '');
  const click = async (label: string): Promise<void> => {
    const button = [...root.querySelectorAll('button')].find((candidate) => candidate.textContent?.trim() === label);
    if (!button) {
      throw new Error(`no button "${label}" (buttons: ${buttons().join(', ')})`);
    }
    button.click();
    await settle(fixture);
  };
  const submit = async (code = '123456'): Promise<void> => {
    const input = root.querySelector<HTMLInputElement>('#two-factor-code');
    if (!input) {
      throw new Error('code input missing');
    }
    input.value = code;
    input.dispatchEvent(new Event('input'));
    await settle(fixture);
    root.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await settle(fixture);
  };

  return {
    buttons,
    click,
    /** The code typed in so far. */
    code: () => root.querySelector<HTMLInputElement>('#two-factor-code')?.value,
    /** Whether the code field is on the page. */
    hasCodeField: () => root.querySelector('#two-factor-code') !== null,
    navigate,
    navigateByUrl,
    sendOtp,
    submit,
    text: () => root.textContent ?? '',
    toasts,
    verifyBackupCode,
    verifyOtp,
    verifyTotp,
  };
}

async function submitCode(answer: LtAuthResponse, redirect?: string) {
  const page = await mountPage(answer, { redirect });
  await page.submit();
  return page;
}

// The page keeps its factors in the history entry, which the specs of one file share.
beforeEach(() => window.history.replaceState(null, ''));

describe('TwoFactorPage: refused second factor', () => {
  it('says "Code ungültig" for a wrong code and stays on the page', async () => {
    const { navigate, navigateByUrl, toasts, verifyTotp } = await submitCode({ error: { code: 'INVALID_CODE', message: 'Invalid code', status: 401 } });

    expect(verifyTotp).toHaveBeenCalledWith({ code: '123456' });
    expect(toasts).toEqual([expect.objectContaining({ description: 'Code ungültig', title: 'Bestätigung fehlgeschlagen' })]);
    expect(navigate).not.toHaveBeenCalled();
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it('sends the user back to the sign-in, with the deep link, when the challenge expired', async () => {
    const { navigate, toasts } = await submitCode({ error: { code: 'INVALID_TWO_FACTOR_COOKIE', message: 'Invalid two factor cookie', status: 401 } }, '/app/settings');

    expect(toasts).toEqual([expect.objectContaining({ description: 'Die Bestätigung ist abgelaufen. Bitte melde dich erneut an.' })]);
    expect(navigate).toHaveBeenCalledWith(['/auth/login'], { queryParams: { redirect: '/app/settings' } });
  });

  it('sends the user back to the sign-in after too many attempts on one challenge', async () => {
    const { navigate, toasts } = await submitCode({ error: { code: 'TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE', message: 'Too many attempts', status: 400 } });

    expect(toasts).toEqual([expect.objectContaining({ description: 'Zu viele Versuche mit diesem Code. Bitte melde dich erneut an.' })]);
    expect(navigate).toHaveBeenCalledWith(['/auth/login'], { queryParams: { redirect: '/app' } });
  });

  it('asks the user to wait while the account is locked, and stays on the page', async () => {
    const { navigate, toasts } = await submitCode({ error: { code: 'ACCOUNT_TEMPORARILY_LOCKED', message: 'Account locked', status: 423 } });

    expect(toasts).toEqual([expect.objectContaining({ description: 'Zu viele Fehlversuche. Die Bestätigung ist für einige Minuten gesperrt, bitte versuche es später erneut.' })]);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('translates a message with an error code, a project code included', async () => {
    const { toasts } = await submitCode({ error: { message: '#PROJ_0001: Gesperrt', status: 403 } });

    expect(toasts).toEqual([expect.objectContaining({ description: 'übersetzt: #PROJ_0001: Gesperrt' })]);
  });
});

/** The marks of the silent sign-in through a social provider (`social-sign-in-marks.ts`); Nuxt: `auth-2fa.test.ts`. */
describe('TwoFactorPage and the marks of the silent sign-in', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    sessionStorage.setItem(SILENT_ATTEMPTED_KEY, '1');
    localStorage.setItem(SIGNED_OUT_KEY, '1');
  });

  const marks = () => [sessionStorage.getItem(SILENT_ATTEMPTED_KEY), localStorage.getItem(SIGNED_OUT_KEY)];

  it('clears them once the code is accepted', async () => {
    const { navigateByUrl } = await submitCode({ data: { user: { email: 'max@example.com', id: 'u1' } }, error: null }, '/app/x');

    expect(navigateByUrl).toHaveBeenCalledWith('/app/x');
    expect(marks()).toEqual([null, null]);
  });

  it('keeps them when the code is refused', async () => {
    await submitCode({ error: { code: 'INVALID_CODE', message: 'Invalid code', status: 401 } });

    expect(marks()).toEqual(['1', '1']);
  });
});

describe('TwoFactorPage and the code by e-mail', () => {
  it('offers no e-mail code to a user the sign-in named for the authenticator app alone', async () => {
    // The API offers both, but mails this user nothing (nest-server keeps users with an app on the app).
    const page = await mountPage(undefined, { apiMethods: ['otp', 'totp'], methods: ['totp'] });

    expect(page.buttons()).not.toContain('Code per E-Mail senden');
    expect(page.hasCodeField()).toBe(true);
    expect(page.text()).toContain('Gib den 6-stelligen Code aus deiner Authenticator-App ein');
    expect(page.sendOtp).not.toHaveBeenCalled();
  });

  it('sends the code on a click when the e-mail code is the only factor, and finishes with verifyOtp', async () => {
    const page = await mountPage(undefined, { methods: ['otp'], redirect: '/app/x' });

    // Nothing is mailed before the user asks, and there is no field for a code that was never sent.
    expect(page.sendOtp).not.toHaveBeenCalled();
    expect(page.hasCodeField()).toBe(false);
    expect(page.text()).toContain('Lass dir einen Code an deine E-Mail-Adresse schicken');
    expect(page.buttons()).not.toContain('Authenticator-Code verwenden');

    await page.click('Code per E-Mail senden');
    expect(page.sendOtp).toHaveBeenCalledTimes(1);
    expect(page.toasts.at(-1)).toMatchObject({ color: 'success', title: 'Code angefordert' });
    expect(page.hasCodeField()).toBe(true);
    expect(page.text()).toContain('E-Mail-Code');
    expect(page.text()).toContain('Gib den Code aus der E-Mail ein');
    expect(page.text()).not.toContain('gerade geschickt');

    await page.submit('482913');

    expect(page.verifyOtp).toHaveBeenCalledWith({ code: '482913' });
    expect(page.verifyTotp).not.toHaveBeenCalled();
    expect(page.navigateByUrl).toHaveBeenCalledWith('/app/x');
  });

  it('starts on the authenticator app where both are named, and switches to the e-mail code on a click', async () => {
    const page = await mountPage(undefined, { methods: ['otp', 'totp'] });
    expect(page.hasCodeField()).toBe(true);

    await page.click('Code per E-Mail senden');
    expect(page.sendOtp).toHaveBeenCalledTimes(1);
    await page.submit('482913');
    expect(page.verifyOtp).toHaveBeenCalledWith({ code: '482913' });

    await page.click('Authenticator-Code verwenden');
    await page.submit('123456');
    expect(page.verifyTotp).toHaveBeenCalledWith({ code: '123456' });
  });

  it('sends a new code on request and empties the field', async () => {
    const page = await mountPage({ error: { code: 'INVALID_CODE', message: 'Invalid code', status: 401 } }, { methods: ['otp'] });
    await page.click('Code per E-Mail senden');
    await page.submit('111111');

    await page.click('Code erneut senden');

    expect(page.sendOtp).toHaveBeenCalledTimes(2);
    expect(page.toasts.at(-1)).toMatchObject({ color: 'success', title: 'Neuer Code angefordert' });
    expect(page.code()).toBe('');
  });

  it('keeps the backup code within reach', async () => {
    const page = await mountPage(undefined, { methods: ['otp'] });

    await page.click('Backup-Code verwenden');
    await page.submit('backup-code-1');

    expect(page.verifyBackupCode).toHaveBeenCalledWith({ code: 'backup-code-1' });
  });

  it('goes back from the backup code to the e-mail code', async () => {
    const page = await mountPage(undefined, { methods: ['otp'] });
    await page.click('Backup-Code verwenden');

    await page.click('E-Mail-Code verwenden');

    expect(page.buttons()).toContain('Code per E-Mail senden');
    expect(page.hasCodeField()).toBe(false);
  });

  // Nothing named and nothing remembered: the page was opened without a sign-in before it.
  it('falls back to the authenticator app where nothing is named and the API offers both', async () => {
    const page = await mountPage(undefined, { apiMethods: ['otp', 'totp'], methods: [] });

    expect(page.buttons()).not.toContain('Code per E-Mail senden');
    expect(page.hasCodeField()).toBe(true);
  });

  it('offers the e-mail code where nothing is named and the API offers nothing else', async () => {
    const page = await mountPage(undefined, { apiMethods: ['otp'], methods: [] });

    expect(page.buttons()).toContain('Code per E-Mail senden');
  });
});

describe('TwoFactorPage after a reload', () => {
  // A reload empties `LtAuthService.twoFactorMethods()`; the history entry stays. Phone browsers reload a tab they
  // dropped while the user read the mail.
  async function reload(options: MountOptions = {}) {
    TestBed.resetTestingModule();
    return mountPage(undefined, { apiMethods: ['otp', 'totp'], ...options, methods: [] });
  }

  it('still asks for the mailed code, without sending another', async () => {
    const before = await mountPage(undefined, { methods: ['otp'] });
    await before.click('Code per E-Mail senden');

    const page = await reload({ redirect: '/app/x' });

    expect(page.text()).toContain('Gib den Code aus der E-Mail ein');
    expect(page.buttons()).toContain('Code erneut senden');
    expect(page.buttons()).not.toContain('Authenticator-Code verwenden');
    expect(page.sendOtp).not.toHaveBeenCalled();

    await page.submit('482913');
    expect(page.verifyOtp).toHaveBeenCalledWith({ code: '482913' });
    expect(page.verifyTotp).not.toHaveBeenCalled();
    expect(page.navigateByUrl).toHaveBeenCalledWith('/app/x');
  });

  it('still offers to send the code when none was requested', async () => {
    await mountPage(undefined, { methods: ['otp'] });

    const page = await reload();

    expect(page.buttons()).toContain('Code per E-Mail senden');
    expect(page.hasCodeField()).toBe(false);
  });

  it('keeps the factor the user switched to, and the switch back', async () => {
    const before = await mountPage(undefined, { methods: ['otp', 'totp'] });
    await before.click('Code per E-Mail senden');

    const page = await reload();

    expect(page.text()).toContain('Gib den Code aus der E-Mail ein');
    await page.click('Authenticator-Code verwenden');
    await page.submit('123456');
    expect(page.verifyTotp).toHaveBeenCalledWith({ code: '123456' });

    const again = await reload();
    expect(again.text()).toContain('Gib den 6-stelligen Code aus deiner Authenticator-App ein');
  });

  it('remembers no requested code when sending it failed', async () => {
    const before = await mountPage(undefined, { methods: ['otp'], sendAnswer: { error: { message: 'Too many requests', status: 429 } } });
    await before.click('Code per E-Mail senden');

    const page = await reload();

    expect(page.buttons()).toContain('Code per E-Mail senden');
    expect(page.hasCodeField()).toBe(false);
  });

  it('starts over with a new sign-in, whatever the history entry holds', async () => {
    window.history.replaceState(twoFactorState({ method: 'otp', methods: ['otp'], otpSent: true }), '');

    const page = await mountPage(undefined, { apiMethods: ['otp', 'totp'], methods: ['totp'] });

    expect(page.text()).toContain('Gib den 6-stelligen Code aus deiner Authenticator-App ein');
    expect(page.buttons()).not.toContain('Code erneut senden');
    expect(recallTwoFactor(window.history.state)).toEqual({ method: 'totp', methods: ['totp'], otpSent: false });
  });

  it("leaves the router's own keys in the history entry", async () => {
    window.history.replaceState({ navigationId: 7 }, '');

    await mountPage(undefined, { methods: ['otp'] });

    expect(window.history.state).toMatchObject({ navigationId: 7 });
  });
});

describe('TwoFactorPage error texts for the code by e-mail', () => {
  // verify-otp counts per code: after five wrong tries, or once the code expired, a new code works within the same
  // sign-in. Sending the user back to the login (as for the authenticator app) would be wrong.
  it.each([
    ['too many attempts on one code', 'TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE', 'Too many attempts. Please request a new code.'],
    ['an expired code', 'OTP_HAS_EXPIRED', 'OTP has expired'],
  ])('asks for a new code after %s and stays on the page', async (_label, code, message) => {
    const page = await mountPage({ error: { code, message, status: 400 } }, { methods: ['otp'] });
    await page.click('Code per E-Mail senden');

    await page.submit();

    expect(page.toasts.at(-1)?.description).toContain('neuen Code');
    expect(page.navigate).not.toHaveBeenCalled();
    expect(page.buttons()).toContain('Code erneut senden');
  });

  it('asks the user to wait while the account is locked, and stays on the page', async () => {
    // verify-otp answers 429 for a locked account; send-otp mails it nothing and still answers `{ status: true }`.
    const page = await mountPage({ error: { code: 'ACCOUNT_TEMPORARILY_LOCKED', message: 'Account locked', status: 429 } }, { methods: ['otp'] });
    await page.click('Code per E-Mail senden');

    await page.submit();

    expect(page.toasts.at(-1)).toMatchObject({ description: 'Zu viele Fehlversuche. Die Bestätigung ist für einige Minuten gesperrt, bitte versuche es später erneut.' });
    expect(page.navigate).not.toHaveBeenCalled();
  });

  it('says "Code ungültig" for a wrong code', async () => {
    const page = await mountPage({ error: { code: 'INVALID_CODE', message: 'Invalid code', status: 401 } }, { methods: ['otp'] });
    await page.click('Code per E-Mail senden');

    await page.submit();

    expect(page.toasts.at(-1)).toEqual({ color: 'error', description: 'Code ungültig', title: 'Bestätigung fehlgeschlagen' });
  });

  it('sends the user back to the login when the sign-in itself expired before the code was sent', async () => {
    const page = await mountPage(undefined, {
      methods: ['otp'],
      redirect: '/app/settings',
      sendAnswer: { data: null, error: { code: 'INVALID_TWO_FACTOR_COOKIE', message: 'Invalid two factor cookie', status: 401 } },
    });

    await page.click('Code per E-Mail senden');

    expect(page.toasts.at(-1)).toMatchObject({ color: 'error', description: 'Die Bestätigung ist abgelaufen. Bitte melde dich erneut an.', title: 'Code nicht gesendet' });
    expect(page.navigate).toHaveBeenCalledWith(['/auth/login'], { queryParams: { redirect: '/app/settings' } });
    expect(page.hasCodeField()).toBe(false);
  });

  it('shows German text when the code could not be sent for another reason', async () => {
    const page = await mountPage(undefined, { methods: ['otp'], sendAnswer: { data: null, error: { message: 'Too many requests. Please try again later.', status: 429 } } });

    await page.click('Code per E-Mail senden');

    expect(page.toasts.at(-1)).toEqual({
      color: 'error',
      description: 'Der Code konnte nicht gesendet werden. Bitte versuche es gleich noch einmal.',
      title: 'Code nicht gesendet',
    });
    expect(page.navigate).not.toHaveBeenCalled();
    expect(page.hasCodeField()).toBe(false);
  });

  it('says that an e-mail-code account without backup codes has none', async () => {
    // A user who turned the code by e-mail on before the API wrote backup codes for it has none, and
    // verify-backup-code answers BACKUP_CODES_NOT_ENABLED.
    const page = await mountPage({ error: { code: 'BACKUP_CODES_NOT_ENABLED', message: 'Backup codes are not enabled', status: 400 } }, { methods: ['otp'] });
    await page.click('Backup-Code verwenden');

    await page.submit('backup-code-1');

    expect(page.toasts.at(-1)).toMatchObject({ description: 'Für dein Konto gibt es keine Backup-Codes. Melde dich mit dem Code aus der E-Mail an.' });
    expect(page.navigate).not.toHaveBeenCalled();
  });

  it('says so when the request does not reach the API', async () => {
    const page = await mountPage(undefined, { methods: ['otp'] });
    page.sendOtp.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await page.click('Code per E-Mail senden');

    expect(page.toasts.at(-1)).toMatchObject({ color: 'error', title: 'Code nicht gesendet' });
    expect(page.buttons()).toContain('Code per E-Mail senden');
  });
});
