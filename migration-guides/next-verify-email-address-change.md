# Migration Guide: the verify-email page recognises the link of an address change

An expired link of an address change offered "Neue E-Mail senden" on `/auth/verify-email`. The API sends no mail for such
a link, but the page reported "E-Mail gesendet", and the user waited for a mail that never came.

**Now the page says** that the change has to be started again, and offers no mail. nest-server 12.24.6 and newer name the
case (`reason: 'EMAIL_CHANGE'` from `POST /iam/resend-verification-email`). Against an older API the page behaves as before.

This concerns only an app whose API switches on Better Auth's `user.changeEmail` (off by default).

## Upgrade steps (existing project)

In an `lt fullstack` monorepo, the steps happen in `projects/app/`. Take over from `src/app/auth/`:

1. `verify-email-memory.ts`: the history entry has the new field `emailChange`, so a reload does not offer the mail again.
2. `verify-email-page.ts` and `verify-email-page.html`.
3. The tests `verify-email-memory.spec.ts` and `verify-email-page.spec.ts`.

The message sends the user to their profile ("in deinem Profil"). An app that changes the address elsewhere adapts
`EMAIL_CHANGE_MESSAGE`.