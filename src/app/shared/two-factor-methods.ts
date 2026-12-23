import type { LtTwoFactorMethod } from '@lenne.tech/ng-base/auth/provide';

/**
 * Which second factors the pages offer: a code from an authenticator app (`totp`) and a code by e-mail (`otp`,
 * nest-server 12.20.1 with `betterAuth.twoFactor.otp`). Nuxt template: `app/utils/two-factor-methods.ts`.
 *
 * Two lists exist, and they answer different questions. `/iam/features` names what the API offers at all
 * (`twoFactorMethods`), which decides what `/app/settings/security` lets a user switch on. The answer of a sign-in that
 * waits for the second factor names what THIS user can finish it with (`LtAuthService.twoFactorMethods()`), which
 * decides what `/auth/2fa` offers. A user with an authenticator app is named `totp` alone: the API mails them no code
 * (nest-server keeps them on the app, because the mailbox also receives the password reset), so the 2FA page must
 * never offer the e-mail code from the features list.
 */

function isTwoFactorMethod(value: unknown): value is LtTwoFactorMethod {
  return value === 'otp' || value === 'totp';
}

/**
 * Whether the API offers `method` to switch on, from the `twoFactorMethods` of `/iam/features`.
 *
 * Without a list (an API before 12.20.1, an empty list or no answer yet) the API knows the authenticator app alone, as
 * before.
 *
 * @param listed `auth.features()['twoFactorMethods']`.
 * @param method The factor to ask about.
 */
export function apiOffersTwoFactorMethod(listed: unknown, method: LtTwoFactorMethod): boolean {
  if (!Array.isArray(listed) || listed.length === 0) {
    return method === 'totp';
  }
  return listed.includes(method);
}

/**
 * The second factors `/auth/2fa` offers for the sign-in that waits for one.
 *
 * `named` is what the sign-in answer named for this user; the page keeps it across a reload
 * (`auth/two-factor-memory.ts`). Where it is empty, because the page was opened without a sign-in before it, the page
 * falls back to the authenticator app, as before 12.20.1; to the e-mail code only where the API offers nothing else
 * (`totp: false`), because then every user with 2FA has it.
 *
 * @param named `auth.twoFactorMethods()`, or after a reload what the page remembered of it.
 * @param listed `auth.features()['twoFactorMethods']`.
 * @returns At least one factor, in the order named.
 */
export function signInTwoFactorMethods(named: readonly unknown[], listed: unknown): LtTwoFactorMethod[] {
  const known = [...new Set(named.filter(isTwoFactorMethod))];
  if (known.length > 0) {
    return known;
  }
  if (!apiOffersTwoFactorMethod(listed, 'totp') && apiOffersTwoFactorMethod(listed, 'otp')) {
    return ['otp'];
  }
  return ['totp'];
}
