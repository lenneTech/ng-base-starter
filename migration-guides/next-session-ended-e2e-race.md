# Migration Guide: next — the E2E check for a session the API ended no longer fails at random

A change to one E2E spec. The app and the API do not change.

**`tests/e2e/auth-session-ended.spec.ts` (added in 22.1.4) failed now and then in the full suite.** It ends the session
on the API and then checks that the browser's auth-state cookie still names the user, before a reload shows the
sign-out. `DefaultLayout` checks the session right after the first render (`validateSession()`, followed by the JWT
prefetch and the AI status). When the test's sign-out overtook that check, the app signed the visitor out on its answer,
before the reload, and the cookie check failed with `Expected: "<address>" Received: undefined`. Seen on 2026-11-30 in
1 of 3 full cookie runs; the spec alone passed 8 of 8, which is how a race looks.

The cause is measured, not guessed: holding the page's `GET /iam/get-session` until the API had ended the session made
the old spec fail with exactly that message every time.

**Now the spec waits until the page has no API request on its way** before it ends the session. A small helper,
`trackApiRequests(page)`, counts the page's requests to the API (direct, or through the app's `/api` and `/iam` proxy)
and `settled()` resolves once none was in flight for half a second. `page.waitForLoadState('networkidle')` does not do
this: it fires once per navigation and can be reached before the requests after the first render start.

| Project                                    | What to do                              |
| ------------------------------------------ | --------------------------------------- |
| Has `tests/e2e/auth-session-ended.spec.ts` | Take over the starter's file, or step 1 |
| Does not have the spec                     | Nothing                                 |

## Upgrade steps (existing project)

In an `lt fullstack` monorepo, the steps happen in `projects/app/`. Vendor mode changes nothing here.

### 1. The spec

Take over `tests/e2e/auth-session-ended.spec.ts` from the starter. If you changed the file, add `trackApiRequests()`
(with `Page` and `Request` in the type import from `@playwright/test`) and use it in the test:

```ts
await registerUser(page, user, features);
const apiRequests = trackApiRequests(page);
await gotoAndWaitForHydration(page, '/app');
await expect(page.getByRole('button', { name: 'Abmelden' }).first()).toBeVisible();
// The app's own session check after the first render has to be answered before the API ends the session.
await apiRequests.settled();
```

## Check it

```bash
pnpm exec playwright test tests/e2e/auth-session-ended.spec.ts --repeat-each=8   # needs a running API, see docs/e2e-auth.md
```

All runs pass, also inside the full suite.