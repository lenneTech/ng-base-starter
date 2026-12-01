# Migration Guide: next — the 2FA setup works without scanning the QR code

A change to one page plus a new helper. The API does not change.

**Up to now, only someone who could scan the QR code could set up two-factor authentication.** `/app/settings/security`
showed the QR code with `role="img"` and a name, so a screen reader announced it, but the key behind the code appeared
nowhere as text. Nobody who could not scan got any further: not a screen-reader user, not someone with the authenticator
on the same computer, not someone using a password manager on the desktop. The Nuxt template had the same gap; a browser
walk-through in a project generated from it found it.

**Now the key appears below the QR code.** The page shows "Scannen nicht möglich? Gib diesen Schlüssel in deiner App
ein:" and the key in blocks of four. `totpSecretOf()` (`src/app/settings/two-factor-setup.ts`) reads it from the
`secret` parameter of the `totpURI` that Better Auth returns from `twoFactor.enable`. The key is the same secret the QR
code already puts on the screen, so showing it exposes nothing new. "Abbrechen" removes the key together with the QR
code.

**The forms of the 2FA section come back clean.** Three of them showed an error under an empty field nobody had typed
into yet, because the page emptied only a field's value and a submit had marked it touched:

- "Abbrechen" after "2FA aktivieren" brought the password form back with "Passwort ist erforderlich". A submit with Enter
  kept it even where the value and touched state were reset at once: the field still had the focus when the setup
  replaced the form, and that blur marked it touched again.
- Switching 2FA off and on again in one visit opened the setup with "Code ist erforderlich" under the code field.
- "2FA deaktivieren" after a cancelled attempt reopened with that attempt's error, and with its password still in the
  field.

The page now resets each form, value and touched state, when the form appears, not when it goes. The review of this
change found them.

Same behaviour as the Nuxt template (nuxt-base-starter, `migration-guides/next-two-factor-setup-key.md` there). In
`tests/e2e/auth-lifecycle.spec.ts`, step 4 now sets up 2FA with the key as the page shows it, and step 5 signs in with
it.

| Project                                     | What to do                                 |
| ------------------------------------------- | ------------------------------------------ |
| Has the starter's 2FA setup on its own page | Steps 1 and 2                              |
| Also has the starter's unit and E2E tests   | Step 3 as well                             |
| Has its own 2FA setup                       | The same check: named QR code, key as text |

## Upgrade steps (existing project)

In an `lt fullstack` monorepo, the steps happen in `projects/app/`. Vendor mode changes nothing here: the page, the
helper and the tests are project code.

### 1. The helper

Take over from the starter:

- `src/app/settings/two-factor-setup.ts` (`totpSecretOf()`)
- `src/app/settings/two-factor-setup.spec.ts`

### 2. The page

In `src/app/settings/security-page.ts`, import the helper and keep the key next to `qrCodeSvg`:

```ts
import { totpSecretOf } from './two-factor-setup';

/** The key of the QR code as text, for whoever cannot scan it (`two-factor-setup.ts`). */
protected readonly totpSecret = signal('');
```

Set it in `enable2FA()` right after the QR code, and clear it in `resetTotpSetup()`:

```ts
this.qrCodeSvg.set(this.sanitizer.bypassSecurityTrustHtml(svg));
this.totpSecret.set(totpSecretOf(data.totpURI));
```

```ts
this.qrCodeSvg.set(null);
this.totpSecret.set('');
```

In `src/app/settings/security-page.html`, below the `@if (qrCodeSvg(); as svg) { … }` block:

```html
@if (totpSecret(); as secret) {
<p class="text-center text-sm text-muted-foreground">
  Scannen nicht möglich? Gib diesen Schlüssel in deiner App ein:
  <code class="mt-1 block font-mono text-base text-foreground select-all">{{ secret }}</code>
</p>
}
```

Do not add `break-all` to the `<code>`: it lets a line break fall between any two characters, which would split the
blocks of four. No block is longer than four characters, so the line wraps at the spaces.

If your QR code container still lacks them, give it `role="img"` and `aria-label="QR-Code für die Authenticator-App"`.

Reset each form when it appears, with `reset()` of Signal Forms (value and touched state), instead of setting only its
model:

```ts
// enable2FA(), on success: the setup appears with a clean code field
this.totpForm().reset({ code: '' });
this.showTotpSetup.set(true);
this.enableForm().reset({ password: '' }); // was: this.enableModel.set({ password: '' })

// disable2FA(), on success
this.disableForm().reset({ password: '' }); // was: this.disableModel.set({ password: '' })

// resetTotpSetup(): the password form appears again
protected resetTotpSetup(): void {
  this.enableForm().reset({ password: '' });
  this.showTotpSetup.set(false);
  this.totpForm().reset({ code: '' }); // was: this.totpModel.set({ code: '' })
  this.qrCodeSvg.set(null);
  this.totpSecret.set('');
}

// new: the form to switch 2FA off appears
protected openDisable2FA(): void {
  this.disableForm().reset({ password: '' });
  this.show2FADisable.set(true);
}
```

In `src/app/settings/security-page.html`, the "2FA deaktivieren" button that opens the form calls it:
`(click)="openDisable2FA()"` instead of `(click)="show2FADisable.set(true)"`.

### 3. The tests (optional)

- `src/app/settings/security-page.spec.ts`: take over the starter's file, or add its
  `describe('SecurityPage: the 2FA setup works without scanning the QR code')` along with the changed `renderPage()`
  (a second parameter for the answer of `twoFactor.enable`, the helpers `enableTwoFactor()` and `click()`). Find the QR
  code by its name, not by `[role="img"]`: every `ng-icon` on the page carries that role as well. Three cases pin the
  resets: "brings the password form back empty and without an error after cancelling", "shows the code field without an
  error when the setup opens again after a verification", and, in `describe('SecurityPage: the form to switch 2FA
  off')`, "opens without the error of an earlier attempt that was cancelled" (`renderPage()` takes
  `{ twoFactorEnabled: true }` as third parameter; the overlay fake returns `{ closed }`, the `twoFactor.verifyTotp` fake
  succeeds).
- `tests/e2e/auth-lifecycle.spec.ts`, step 4: the starter submits the password once with Enter and cancels before it
  sets up 2FA, and expects the field without `aria-invalid` and without "Passwort ist erforderlich". jsdom fires no blur
  when it removes a focused field, so only a real browser shows that case.
- `tests/e2e/auth-lifecycle.spec.ts`, step 4, further down: replace the wait for `.bg-white svg` and the
  `generateTOTP(secret!)` after it with:

```ts
// The QR code has a name for screen readers, and its key stands under it as text
await expect(page.getByRole('img', { name: 'QR-Code für die Authenticator-App' })).toBeVisible({ timeout: 10000 });
const shownKey = ((await page.getByText('Scannen nicht möglich?').locator('code').textContent()) ?? '').replace(/\s+/g, '').toUpperCase();
expect(shownKey, 'the key shown as text should be the secret of the QR code').toBe(secret);

// Enrol with the key as shown, as somebody does who cannot scan the QR code
const totpCode = generateTOTP(shownKey);
```

`generateTOTP` is already imported there from `@lenne.tech/ng-base/testing`.

## Check it

```bash
pnpm exec ng test --watch=false --include 'src/app/settings/**/*.spec.ts'
pnpm exec playwright test tests/e2e/auth-lifecycle.spec.ts   # needs a running API, see docs/e2e-auth.md
```

In the browser: on `/app/settings/security`, after "2FA aktivieren", the key appears in blocks of four below the QR code.
Type it into an authenticator app by hand; the code the app then shows completes "Verifizieren".