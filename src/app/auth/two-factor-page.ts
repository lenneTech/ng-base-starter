import { afterNextRender, Component, computed, type ElementRef, inject, Injector, input, signal, viewChild } from '@angular/core';
import { form, FormField, FormRoot, required, validateStandardSchema } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { LtErrorTranslationService, LtToastService } from '@lenne.tech/ng-base';
import { LtAuthService, type LtTwoFactorMethod } from '@lenne.tech/ng-base/auth';
import { HlmButton, HlmInput, LtFormField, LtPageCard } from '@lenne.tech/ng-base/ui';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideShieldCheck } from '@ng-icons/lucide';

import { errorText } from '../shared/error-text';
import { fieldError } from '../shared/field-error';
import { signInTwoFactorMethods } from '../shared/two-factor-methods';
import { twoFactorSchema, type TwoFactorModel } from './auth-schemas';
import { safeRedirectTarget } from './safe-redirect-target';
import { injectSocialSignInMarks } from './social-sign-in-marks';
import { recallTwoFactor, twoFactorState } from './two-factor-memory';

interface Refusal {
  restart: boolean;
  text: string;
}

/**
 * Better Auth's refusals of the second factor that are not a wrong code. They carry no `#…_0000:` marker, so
 * `errorText` alone would show each as "Code ungültig", and the user would retry a code that cannot work. `restart`:
 * the challenge is spent, only a new sign-in starts another one (the Nuxt template's `pages/auth/2fa.vue`, #38).
 */
const TWO_FACTOR_REFUSALS: Readonly<Record<string, Refusal>> = {
  ACCOUNT_TEMPORARILY_LOCKED: {
    restart: false,
    text: 'Zu viele Fehlversuche. Die Bestätigung ist für einige Minuten gesperrt, bitte versuche es später erneut.',
  },
  INVALID_TWO_FACTOR_COOKIE: { restart: true, text: 'Die Bestätigung ist abgelaufen. Bitte melde dich erneut an.' },
  TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: { restart: true, text: 'Zu viele Versuche mit diesem Code. Bitte melde dich erneut an.' },
};

/**
 * The refusals that mean something else for a code by e-mail. verify-otp counts the attempts per code, not per sign-in
 * as verify-totp does, so after five wrong tries, or once the code expired (three minutes by default), a new code works
 * within the same sign-in.
 */
const EMAIL_CODE_REFUSALS: Readonly<Record<string, Refusal>> = {
  OTP_HAS_EXPIRED: { restart: false, text: 'Der Code ist abgelaufen. Fordere einen neuen Code an.' },
  TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: { restart: false, text: 'Zu viele Versuche mit diesem Code. Fordere einen neuen Code an.' },
};

/**
 * A refusal of a backup code that is not a wrong code: an account that turned the code by e-mail on without backup
 * codes has none, and verify-backup-code refuses every code it is given.
 */
const BACKUP_CODE_REFUSALS: Readonly<Record<string, Refusal>> = {
  BACKUP_CODES_NOT_ENABLED: { restart: false, text: 'Für dein Konto gibt es keine Backup-Codes. Melde dich mit dem Code aus der E-Mail an.' },
};

/**
 * `/auth/2fa`: the second step of a sign-in that started on `/auth/login`, with a code from an authenticator app, a
 * code by e-mail (nest-server 12.20.1 with `betterAuth.twoFactor.otp`) or a backup code.
 *
 * It completes the sign-in and therefore owns the final navigation and the deep link (`?redirect=`, forwarded by the
 * login page, validated by `safeRedirectTarget`). ng-base sets the user and the auth mode (cookie or JWT) itself once
 * a code is accepted, which the Nuxt page had to do by hand.
 *
 * The factors on offer are the ones the sign-in answer named for this user (`LtAuthService.twoFactorMethods()`), never
 * what the API offers at all: a user with an authenticator app gets no mail (`shared/two-factor-methods.ts`). The
 * e-mail code is mailed only on a click, so a reload or a second tab never sends one nobody asked for.
 *
 * A reload empties that list, so the page keeps it in its history entry, together with the factor in use and whether a
 * code was requested (`two-factor-memory.ts`).
 */
@Component({
  imports: [FormField, FormRoot, HlmButton, HlmInput, LtFormField, LtPageCard, NgIcon, RouterLink],
  providers: [provideIcons({ lucideShieldCheck })],
  selector: 'app-two-factor-page',
  templateUrl: './two-factor-page.html',
})
export class TwoFactorPage {
  readonly redirect = input<unknown>();

  private readonly auth = inject(LtAuthService);
  private readonly errors = inject(LtErrorTranslationService);
  private readonly injector = inject(Injector);
  private readonly marks = injectSocialSignInMarks();
  private readonly router = inject(Router);
  private readonly toast = inject(LtToastService);

  private readonly codeInput = viewChild<ElementRef<HTMLInputElement>>('codeInput');

  protected readonly loading = signal(false);
  protected readonly useBackupCode = signal(false);
  /** The factor the user switched to; until then the authenticator app where it is named. */
  private readonly pickedMethod = signal<LtTwoFactorMethod | null>(null);
  protected readonly otpSent = signal(false);
  protected readonly sendingOtp = signal(false);
  private readonly redirectTarget = computed(() => safeRedirectTarget(this.redirect()));

  /** The factors the history entry remembers; filled after a reload only, when the sign-in's own list is gone. */
  private readonly rememberedMethods = signal<readonly string[]>([]);
  /** The second factors this sign-in can be finished with (`signInTwoFactorMethods` decides where none is known). */
  private readonly methods = computed(() => {
    const named = this.auth.twoFactorMethods();
    return signInTwoFactorMethods(named.length > 0 ? named : this.rememberedMethods(), this.auth.features()['twoFactorMethods']);
  });
  /** The factor in use: the one the user picked, else the authenticator app where it is named. */
  protected readonly method = computed<LtTwoFactorMethod>(() => this.pickedMethod() ?? (this.methods().includes('totp') ? 'totp' : 'otp'));
  /** The other factor named for this sign-in, offered as a switch. */
  protected readonly otherMethod = computed(() => this.methods().find((candidate) => candidate !== this.method()));
  /** A code by e-mail has to be requested first; until then there is nothing to type in. */
  protected readonly awaitingOtp = computed(() => !this.useBackupCode() && this.method() === 'otp' && !this.otpSent());

  protected readonly hint = computed(() => {
    if (this.useBackupCode()) {
      return 'Gib einen deiner Backup-Codes ein';
    }
    if (this.method() === 'totp') {
      return 'Gib den 6-stelligen Code aus deiner Authenticator-App ein';
    }
    return this.otpSent() ? 'Gib den Code aus der E-Mail ein' : 'Lass dir einen Code an deine E-Mail-Adresse schicken';
  });

  protected readonly codeLabel = computed(() => {
    if (this.useBackupCode()) {
      return 'Backup-Code';
    }
    return this.method() === 'otp' ? 'E-Mail-Code' : 'Authentifizierungscode';
  });

  private readonly model = signal<TwoFactorModel>({ code: '' });
  protected readonly codeForm = form(
    this.model,
    (path) => {
      required(path.code, { message: 'Code ist erforderlich' });
      validateStandardSchema(path, twoFactorSchema);
    },
    { name: 'twoFactor', submission: { action: async (field) => this.verify(field().value().code) } },
  );
  protected readonly fieldError = fieldError;

  constructor() {
    // Where neither the sign-in nor the history entry names a factor, what the API offers decides.
    void this.auth.ensureFeatures();
    // After the first render: the server knows no history entry, and hydration needs the same markup from both.
    afterNextRender(() => this.restoreAfterReload());
  }

  /** Takes the factors over from the history entry after a reload; a sign-in that named its own starts a new memory. */
  private restoreAfterReload(): void {
    if (this.auth.twoFactorMethods().length > 0) {
      this.rememberPage();
      return;
    }
    const remembered = recallTwoFactor(window.history.state);
    if (remembered) {
      this.rememberedMethods.set(remembered.methods);
      this.pickedMethod.set(this.methods().find((candidate) => candidate === remembered.method) ?? null);
      this.otpSent.set(remembered.otpSent);
    }
  }

  /** Notes what a reload needs. The URL stays as it is, and so do the router's own keys in the entry. */
  private rememberPage(): void {
    const memory = { method: this.method(), methods: this.methods(), otpSent: this.otpSent() };
    window.history.replaceState({ ...(window.history.state as object | null), ...twoFactorState(memory) }, '');
  }

  protected toggleBackupCode(): void {
    this.useBackupCode.update((value) => !value);
    this.codeForm().reset({ code: '' });
  }

  /** Switches to the other factor named for this sign-in; the code by e-mail is sent right away. */
  protected async switchMethod(next: LtTwoFactorMethod): Promise<void> {
    this.pickedMethod.set(next);
    this.rememberPage();
    this.codeForm().reset({ code: '' });
    if (next === 'otp' && !this.otpSent()) {
      await this.sendOtp();
    }
  }

  /**
   * Mails a code for this sign-in (`POST /iam/two-factor/send-otp`). Each request replaces the code mailed before, so the
   * field is emptied, and the focus goes to it: the button that sent the first code is gone once the field appears.
   */
  protected async sendOtp(): Promise<void> {
    this.sendingOtp.set(true);
    try {
      const { error } = await this.auth.twoFactor.sendOtp();
      if (error) {
        // Only the sign-in itself can have expired here; the code-specific refusals come from verify-otp.
        const refusal = error.code ? TWO_FACTOR_REFUSALS[error.code] : undefined;
        this.toast.show({
          color: 'error',
          description:
            refusal?.text ?? errorText(error.message, (text) => this.errors.translateError(text), 'Der Code konnte nicht gesendet werden. Bitte versuche es gleich noch einmal.'),
          title: 'Code nicht gesendet',
        });
        if (refusal?.restart) {
          await this.router.navigate(['/auth/login'], { queryParams: { redirect: this.redirectTarget() } });
        }
        return;
      }
      this.codeForm().reset({ code: '' });
      this.toast.show({
        color: 'success',
        description: 'Schau in dein E-Mail-Postfach. Der Code ist nur wenige Minuten gültig.',
        // "angefordert", not "gesendet": send-otp answers `{ status: true }` also when it mails nothing (a locked
        // account), and the page cannot tell the two apart. The lock itself comes from verify-otp (429).
        title: this.otpSent() ? 'Neuer Code angefordert' : 'Code angefordert',
      });
      this.otpSent.set(true);
      this.rememberPage();
      afterNextRender(() => this.codeInput()?.nativeElement.focus(), { injector: this.injector });
    } catch {
      this.toast.show({ color: 'error', description: 'Der Code konnte gerade nicht gesendet werden. Bitte versuche es später erneut.', title: 'Code nicht gesendet' });
    } finally {
      this.sendingOtp.set(false);
    }
  }

  /** What a refusal of the second factor means for the factor in use. */
  private refusalOf(code: string | undefined): Refusal | undefined {
    if (!code) {
      return undefined;
    }
    if (this.useBackupCode()) {
      return BACKUP_CODE_REFUSALS[code] ?? TWO_FACTOR_REFUSALS[code];
    }
    return (this.method() === 'otp' ? EMAIL_CODE_REFUSALS[code] : undefined) ?? TWO_FACTOR_REFUSALS[code];
  }

  private async verify(code: string): Promise<undefined> {
    this.loading.set(true);
    try {
      const backup = this.useBackupCode();
      const otp = !backup && this.method() === 'otp';
      // The three share one signature and drop Better Auth's opaque session token from their answer (ng-base).
      const verify = backup ? this.auth.twoFactor.verifyBackupCode : otp ? this.auth.twoFactor.verifyOtp : this.auth.twoFactor.verifyTotp;
      const result = await verify({ code });
      if (result.error) {
        // Not `translateError(x) || fallback`: translateError returns its input when it cannot translate it. Better
        // Auth's own answers ("Invalid code") carry no error code and get the German text instead (`errorText`).
        const refusal = this.refusalOf(result.error.code);
        this.toast.show({
          color: 'error',
          description: refusal?.text ?? errorText(result.error.message, (text) => this.errors.translateError(text), backup ? 'Backup-Code ungültig' : 'Code ungültig'),
          title: 'Bestätigung fehlgeschlagen',
        });
        if (refusal?.restart) {
          await this.router.navigate(['/auth/login'], { queryParams: { redirect: this.redirectTarget() } });
        }
        return undefined;
      }
      // Signed in: a later visit after the session expired may try the silent sign-in again (`social-sign-in-marks.ts`).
      this.marks.clear();
      await this.router.navigateByUrl(this.redirectTarget());
    } catch {
      this.toast.show({ color: 'error', description: 'Die Bestätigung ist gerade nicht möglich. Bitte versuche es später erneut.', title: 'Bestätigung fehlgeschlagen' });
    } finally {
      this.loading.set(false);
    }
    return undefined;
  }
}
