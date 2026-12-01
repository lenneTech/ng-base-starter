/**
 * The key of a TOTP URI as text, for whoever cannot scan the QR code (Nuxt template: `app/utils/two-factor-setup.ts`).
 *
 * The 2FA setup on `/app/settings/security` showed only the QR code. Somebody who cannot scan it got no further: a
 * screen-reader user, an authenticator app on the same computer, a password manager on the desktop. Every authenticator
 * app also takes the key typed in, so the page shows it under the code. It is the same secret the QR code already shows
 * on screen, so showing it exposes nothing new.
 *
 * Better Auth answers `twoFactor.enable` with `otpauth://totp/<issuer>:<account>?secret=<base32>&issuer=<issuer>&…`.
 * The key is the `secret` parameter, in blocks of four. That is the form Google shows its own keys in, so authenticator
 * apps take it with the spaces, and four characters at a time are easier to type and to hear read out than 32 in a row.
 *
 * @param totpUri The `totpURI` from `twoFactor.enable`.
 * @returns The key in blocks of four, or `''` when the URI cannot be parsed or carries no `secret`.
 */
export function totpSecretOf(totpUri: string): string {
  let secret: null | string;
  try {
    secret = new URL(totpUri).searchParams.get('secret');
  } catch {
    return '';
  }
  return (secret ?? '').replace(/\s+/g, '').replace(/(.{4})(?=.)/g, '$1 ');
}
