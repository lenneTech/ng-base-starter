/**
 * `two-factor-methods.ts`: which second factors `/auth/2fa` and `/app/settings/security` offer, a code from an
 * authenticator app (`totp`) and a code by e-mail (`otp`, nest-server 12.20.1 with `betterAuth.twoFactor.otp`). The
 * pages that use it are pinned in `auth/two-factor-page.spec.ts` and `settings/security-page.spec.ts` (Nuxt template:
 * `tests/unit/utils/two-factor-methods.test.ts`).
 */
import { apiOffersTwoFactorMethod, signInTwoFactorMethods } from './two-factor-methods';

describe('apiOffersTwoFactorMethod', () => {
  it('follows the list /iam/features reports', () => {
    expect(apiOffersTwoFactorMethod(['otp', 'totp'], 'otp')).toBe(true);
    expect(apiOffersTwoFactorMethod(['otp', 'totp'], 'totp')).toBe(true);
    expect(apiOffersTwoFactorMethod(['totp'], 'otp')).toBe(false);
    // `totp: false` on the API: e-mail codes only
    expect(apiOffersTwoFactorMethod(['otp'], 'totp')).toBe(false);
  });

  it.each([
    ['an API before 12.20.1, which reports no list', undefined],
    ['an empty list', []],
    ['a value that is no list', true],
  ])('offers the authenticator app alone for %s', (_label, listed) => {
    expect(apiOffersTwoFactorMethod(listed, 'totp')).toBe(true);
    expect(apiOffersTwoFactorMethod(listed, 'otp')).toBe(false);
  });
});

describe('signInTwoFactorMethods', () => {
  it('takes what the sign-in answer named for this user', () => {
    expect(signInTwoFactorMethods(['otp'], ['otp', 'totp'])).toEqual(['otp']);
    expect(signInTwoFactorMethods(['totp'], ['otp', 'totp'])).toEqual(['totp']);
    expect(signInTwoFactorMethods(['otp', 'totp'], ['otp', 'totp'])).toEqual(['otp', 'totp']);
  });

  it('leaves out names it has no form for, and doubles', () => {
    expect(signInTwoFactorMethods(['sms', 'otp', 'otp'], ['otp'])).toEqual(['otp']);
  });

  // A reload of the 2FA page empties the list the login page's sign-in filled. The page must not offer the e-mail code
  // from what the API offers at all: a user with an authenticator app would wait for a mail that never comes
  // (`send-otp` answers `{ status: true }` and mails them nothing).
  it('falls back to the authenticator app when nothing was named, even where the API offers both', () => {
    expect(signInTwoFactorMethods([], ['otp', 'totp'])).toEqual(['totp']);
    expect(signInTwoFactorMethods([], undefined)).toEqual(['totp']);
  });

  it('falls back to the e-mail code when the API offers nothing else', () => {
    // `totp: false`: every user with 2FA signs in with the e-mail code.
    expect(signInTwoFactorMethods([], ['otp'])).toEqual(['otp']);
  });
});
