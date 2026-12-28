# Migration Guide: deleting a passkey or an AI prompt asks first

Two pages deleted on the first click, for good:

| Page                       | What one click deleted                                                             |
| -------------------------- | ---------------------------------------------------------------------------------- |
| `/app/settings/security`   | A passkey. Without another way to sign in, the user is locked out of their account |
| `/app/settings/ai-prompts` | An AI prompt ("KI-Vorlage")                                                        |

**Now both ask with `LtOverlayService.confirm()`** and name what is deleted, as the pages below `/admin/ai` already did.
The dialog starts on "Abbrechen", so Enter deletes nothing.

## Upgrade steps (existing project)

In an `lt fullstack` monorepo, the steps happen in `projects/app/`. An app that removed one of the pages skips it.

1. `src/app/settings/security-page.ts` and `security-page.html`: take over `deletePasskey()`. It now gets the passkey
   instead of its id, so the button calls `deletePasskey(passkey)`.
2. `src/app/settings/ai-prompts-page.ts`: take over `remove()` and inject `LtOverlayService`.
3. The tests: `security-page.spec.ts`, `ai-prompts-page.spec.ts` and step 6 of `tests/e2e/auth-lifecycle.spec.ts`. An E2E
   test of your own that deletes a passkey has to answer the question:

   ```ts
   await page.getByRole('alertdialog', { name: 'Passkey löschen?' }).getByRole('button', { name: 'Löschen' }).click();
   ```

4. Look for the same gap in your own pages: every button that deletes something for good should ask.