/**
 * What `/auth/2fa` keeps in its history entry across a reload. `two-factor-page.spec.ts` pins what the page does with
 * it, `tests/e2e/auth-two-factor-otp.spec.ts` a real reload.
 */
import { describe, expect, it } from 'vitest';

import { recallTwoFactor, twoFactorState } from './two-factor-memory';

describe('twoFactorState and recallTwoFactor', () => {
  it('hand the factors and the requested code over and back', () => {
    const memory = { method: 'otp', methods: ['otp', 'totp'], otpSent: true };

    expect(recallTwoFactor({ navigationId: 3, ...twoFactorState(memory) })).toEqual(memory);
  });

  it.each([
    ['no state', null],
    ['a state of another page', { navigationId: 3 }],
    ['an entry of the wrong shape', { ltTwoFactor: 'otp' }],
    ['an empty entry', { ltTwoFactor: null }],
    ['no list of factors', { ltTwoFactor: { method: 'otp', methods: 'otp', otpSent: true } }],
    ['a factor that was not named', { ltTwoFactor: { method: 'otp', methods: ['totp'], otpSent: true } }],
  ])('remember nothing from %s', (_label, state) => {
    expect(recallTwoFactor(state)).toBeNull();
  });
});
