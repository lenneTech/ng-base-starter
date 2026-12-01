/**
 * `totpSecretOf()`: the key of a TOTP URI as text, so the 2FA setup works without scanning the QR code (Nuxt template:
 * `tests/unit/utils/two-factor-setup.test.ts`). The page that shows it is pinned in `security-page.spec.ts`.
 */
import { totpSecretOf } from './two-factor-setup';

/** The shape of Better Auth's `totpURI`: issuer and account in the label, the key in `secret`. */
const TOTP_URI = 'otpauth://totp/My%20App:max%40test.com?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=My%20App&digits=6&period=30';

describe('totpSecretOf', () => {
  it('returns the key of the URI in blocks of four', () => {
    expect(totpSecretOf(TOTP_URI)).toBe('JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP');
  });

  it('leaves a short last block without a trailing space', () => {
    expect(totpSecretOf('otpauth://totp/App:a?secret=ABCDEFGHIJ')).toBe('ABCD EFGH IJ');
  });

  it('drops spaces the URI already carries before grouping', () => {
    expect(totpSecretOf('otpauth://totp/App:a?secret=ABCD%20EFGH%20IJKL')).toBe('ABCD EFGH IJKL');
  });

  it.each([
    ['an empty URI', ''],
    ['text that is no URI', 'not a uri'],
    ['a URI without a secret', 'otpauth://totp/App:a?issuer=App'],
    ['a URI with an empty secret', 'otpauth://totp/App:a?secret='],
  ])('returns an empty string for %s', (_, uri) => {
    expect(totpSecretOf(uri)).toBe('');
  });
});
