---
title: Auth E2E suite
description: Prerequisites, backend options and configuration scenarios for the Playwright auth suite.
navigation:
  icon: i-lucide-test-tube
---

How to run `tests/e2e/auth-lifecycle.spec.ts` and `tests/e2e/auth-feature-order.spec.ts`, and
against which backend configurations.

This lived in the two spec file headers until it was deleted by an over-broad regex during a
refactor — silently, because a typecheck does not read comments and nothing else in the repo
carried the knowledge. It lives here now so the next refactor of those files cannot take it
with them.

## Requirements

| Component | Expectation                                                                                  |
| --------- | -------------------------------------------------------------------------------------------- |
| API       | `nest-server-starter` **or** `nest-server` on port 3000, **stdout redirected to a log file** |
| Frontend  | this template on port 3001                                                                   |
| MongoDB   | reachable on `localhost:27017`                                                               |

The stdout redirect is not optional: email-verification tokens are extracted from the server
log, because the token is a **stateless JWT** that is never written to the database (Better
Auth signs it on send and verifies it by signature at redemption — there is no row to read).

`findVerificationToken()` reads both log formats. From nest-server 12.6.0 on the link carries the
token sealed (a JWE nobody can read), and the line names the account by
`UserKey: <16 hex>`, the start of the SHA-256 of the trimmed, lower-cased address; a line with a
`UserKey` is matched by it and nothing else. Before 12.6.0 the line carries Better-Auth's readable
JWT, matched by the address in its payload. 12.6.0 prints the line only in the `local`, `ci` and
`e2e` environments, so an API started otherwise leaves the suite without tokens.

12.6.0 also counts tokens it cannot read at `POST /iam/resend-verification-email` per client
address, 10 an hour per API process. `auth-verify-email-url.spec.ts` sends one per run, so against
an API that keeps running it takes the refusal path from the 11th run in an hour and marks it with
the annotation `rate-limited`. Restart the API, or use `lt dev test`, which starts a fresh one, to
run the address-field path again.

### Where the log is looked for

`tests/e2e/helpers/auth-backend.ts` → `readServerLog()` concatenates every candidate it finds,
in this order:

1. `$NEST_SERVER_LOG`, when set
2. `.lt-dev/api.test.log` — written by `lt dev test`
3. `.lt-dev/api.log` — written by `lt dev up`
4. `/tmp/nest-server.log` — the classic default

2 and 3 are searched upward from the working directory, so a `lt dev` stack at the repo root is
found from inside `projects/app/`.

> **The log contains live bearer credentials.** A verification token grants email verification
> for that account to whoever holds it. Do not upload `.lt-dev/api*.log` or `/tmp/nest-server.log`
> as a CI artefact, and do not ship them to a log aggregator.

### Environment variables

All optional — each falls back to the classic local default.

| Variable                           | Falls back to                           | Used for              |
| ---------------------------------- | --------------------------------------- | --------------------- |
| `NEST_SERVER_LOG`                  | the candidate list above                | explicit log location |
| `NG_PUBLIC_API_URL` / `API_URL`    | `http://localhost:3000`                 | API base              |
| `NG_PUBLIC_SITE_URL` / `APP_URL`   | `http://localhost:3001`                 | app base              |
| `NSC__MONGOOSE__URI` / `MONGO_URI` | `mongodb://127.0.0.1/nest-server-local` | test-data reset       |

Under `lt dev up` / `lt dev test` these are set for you via the `.lt-dev/.env` bridge, so the
same suite runs unchanged against classic ports, a `lt dev` session, and CI.

### An empty database is its own state

The suite assumes an installation that is **past first-run setup**. With zero users the app
routes every visitor to `/auth/setup` instead of `/auth/login`, and specs asserting on the
login redirect fail against a redirect that is entirely correct. `resetTestData()` does not
help here — it deletes, it never seeds.

Migrations do not cover it either: they build the schema, while the first admin is an
application-level decision. Create one before the run:

```bash
curl -X POST http://localhost:3000/system-setup/init \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@test.com","password":"<min 8 chars>","name":"Admin"}'
```

The endpoint refuses once any user exists, so it is safe to leave in a setup script. Locally
this rarely bites, because a development database has users in it from the first day — which
is exactly why it stayed unnoticed until the suite first ran against a fresh CI database.

## Backend options

Any of these can serve the API on port 3000. Each needs its `betterAuth` section configured
per the scenario you want to exercise.

Start it with `PLAYWRIGHT=true`, as the CI job does. nest-server (11.25.6 or later) then reads a
user's roles fresh on every request; otherwise it answers them from a 15-second cache. A role that
`grantAdminRole` writes into the database does not reach that cache, so `auth-admin-role.spec.ts`
and `admin-system.spec.ts` fail against an API started without it: the new sign-in still carries
no admin role. Under `lt dev up` and `lt dev test` the cache is off already (`LT_DEV_ACTIVE`).

**Option A — `nest-server-starter` (standalone template)**

```bash
cd <nest-server-starter>
PLAYWRIGHT=true npm run start > /tmp/nest-server.log 2>&1 &
```

Config: `src/config.env.ts` → `betterAuth`

**Option B — `nest-server` (direct, e.g. while developing the framework)**

```bash
cd <nest-server>
PLAYWRIGHT=true npm run start > /tmp/nest-server.log 2>&1 &
```

Config: `src/config.env.ts` → `betterAuth`

**Option C — a fullstack project (`lt fullstack init`)**

```bash
cd projects/api
PLAYWRIGHT=true npm run start > /tmp/nest-server.log 2>&1 &
```

Config: `projects/api/src/config.env.ts` → `betterAuth`

**Option D — CI (GitHub Actions), automatic**

The `e2e-auth` job in `.github/workflows/test.yml` does all of the above on every push and
pull request: a `mongo:7` service, `lenneTech/nest-server-starter@main` checked out into
`api/`, built, migrated and started with its stdout redirected to `$NEST_SERVER_LOG`, then
this suite against it. Playwright starts the app itself via its `webServer` block.

It is **blocking**, and deliberately so. This is the only job in that pipeline that exercises
behaviour across the client/server boundary — everything else proves this repo is internally
consistent, which is exactly the property that stayed green while a better-auth version split
broke every 2FA activation in every fullstack project. A non-blocking gate without a
visibility path is worse than no gate: it keeps looking like a net while catching nothing.

The job never uploads `$NEST_SERVER_LOG` as an artefact — see the credentials warning above.
Only the Playwright report is kept, and only on failure.

If the job ever gets too slow to block on, shard it the way lt-monorepo's `app:test` does
(`parallel: 2`) rather than demoting it to advisory.

### The AI module (`ai-visibility.spec.ts`, `ai-settings-mcp-confirmation.spec.ts`, `ai-prompts-*.spec.ts`)

The app shows its AI pages only while the API runs its AI module, read from the public
`GET /ai/status` (nest-server 12.3.1 or later): 200 `{ mcp }` while it runs, 404 while it is off.
`nest-server-starter` leaves the module off: its `config.env.ts` has no `ai` block. Two variables
switch the module and its MCP server on, with any of the options above:

```bash
NSC__AI__ENCRYPTION_SECRET=<any 32 characters> NSC__AI__MCP__ENABLED=true PLAYWRIGHT=true npm run start > /tmp/nest-server.log 2>&1 &
```

Check it with `curl -s localhost:3000/ai/status`: `{"mcp":true}` means both are on, 404 means the
module is off or nest-server is older.

- `ai-visibility.spec.ts` checks whichever state the API is in: with the module on, the AI links
  show and `/app/settings/ai` opens; with it off, there are no links and the route goes to `/app`.
  A run that sets `NSC__AI__ENCRYPTION_SECRET` expects it on and fails on a 404.
- `ai-settings-mcp-confirmation.spec.ts` needs the MCP server, because the card appears only with
  it. It skips without one, unless the run sets `NSC__AI__MCP__ENABLED`: then it fails.
- `ai-prompts-include-disabled.spec.ts` needs the module. It checks that every load of
  `/app/settings/ai-prompts` asks for the disabled prompts too (`?includeDisabled=true`), the reload
  after a save included, and that the chat picker on `/app/ai` never does. Whether the page then
  shows a disabled prompt depends on the API: nest-server 12.7.0 lists it, an older one ignores the
  parameter, which the spec notes as the annotation `api-before-12.7.0`. It skips without the module,
  unless the run sets `NSC__AI__ENCRYPTION_SECRET`: then it fails.
- `ai-prompts-unsaved-changes.spec.ts` needs the module, under the same condition. It types into the prompt form and
  leaves by a link, the back button and "Abmelden": each asks first.

Both `e2e-auth` jobs (this repo's root workflow and the template's own) set both variables. The
trigger is deliberately not `CI`: an lt-monorepo's `app:test` runs this suite with `CI=true`
against an API whose module is off, where `ai-visibility` checks the off state and the MCP and
prompt specs skip.

### Social providers (`auth-social-sign-in.spec.ts`)

Needs no provider: the spec answers every API request of the browser itself (`/iam/features`,
`/iam/sign-in/social`, the session calls) and checks what the app sends and shows, including that
no HTML document the server sends contains the provider's `error_description` (the login route
answers it with a 302). A real round trip through a provider needs a configured tenant and is not
part of the suite.

The first paint is checked in a browser context with JavaScript off, which shows the server's HTML
by itself. The silent sign-in is fixed at server start, so its six tests (first paint, marked tab,
provider not listed, failed `/iam/features`, the round trip without provider session, sign-out in
one tab and no attempt in a second tab of the same browser context) run only when the app was
started with `NG_PUBLIC_AUTH_SILENT_PROVIDER=microsoft` and skip otherwise; one test, the first
paint as the form, runs only without it; the other four pass either way.

The server renders the login page with the feature flags it fetched itself and hands them to the
browser (`provideLtAuth()` waits for them on the server). Against a real API without `microsoft`
it therefore renders the form, correctly, and the browser stubs come too late. So the silent part
needs an API the server cannot reach; the app on a port of its own, without any API:

```bash
NG_PUBLIC_SITE_URL=http://localhost:4391 NG_PUBLIC_API_URL=http://127.0.0.1:59998 \
NG_API_URL=http://127.0.0.1:59998 NG_PUBLIC_API_PROXY=false NG_PUBLIC_APP_ENV=local \
NG_PUBLIC_AUTH_SILENT_PROVIDER=microsoft npx playwright test tests/e2e/auth-social-sign-in.spec.ts
```

The same command without `NG_PUBLIC_AUTH_SILENT_PROVIDER` runs the other five.

### Sign-in methods (`auth-sign-in-methods.spec.ts`)

Checks that the login page offers exactly the sign-in methods `GET /iam/features` reports, in the
server's HTML and after hydration, and that `/auth/register` and `/auth/forgot-password` send the
visitor to the login when the API has no e-mail and password, replacing the history entry. Against an API as nest-server-starter ships it, it checks that the
form, "Passwort vergessen?", "Registrieren" and the passkey button stay. The case it was written for,
an API that signs in through a provider alone (nest-server 12.11.0+), needs an API started with

```bash
NSC__BETTER_AUTH__EMAIL_AND_PASSWORD__ENABLED=false \
NSC__BETTER_AUTH__SOCIAL_PROVIDERS__GITHUB__CLIENT_ID=any-value \
NSC__BETTER_AUTH__SOCIAL_PROVIDERS__GITHUB__CLIENT_SECRET=any-value \
PLAYWRIGHT=true pnpm run start:e2e:dist
```

and the spec run with `E2E_SIGN_IN_CASE=providers-only`, which makes it fail instead of skipping when
the API offers e-mail and password after all. The button only starts the round trip, which the spec
never takes, so the provider values need not be real. The `e2e-auth` job runs it that way on the
empty database, with `NSC__SYSTEM_SETUP__HTTP_INIT=false` so no page goes to the setup.

The security page cannot run against such an API here: nobody signs in there without a real provider
round trip. `src/app/settings/security-page.spec.ts` pins which sections it shows for each answer.

### A session the API ended (`auth-session-ended.spec.ts`)

Registers a user, ends the session on the API (`POST /iam/sign-out` with the browser's session cookie,
from a request context of its own, so the browser keeps its cookies and the auth-state cookie), and
reloads `/app`. Since ng-base 22.1.4 the app signs the visitor out then; the next guarded page goes to
`/auth/login?redirect=%2Fapp%2Fsettings%2Fsecurity`, and the sign-in leads back to it. With ng-base
22.1.3 the reload left the visitor signed in (measured 2026-11-26).

Cookie mode only: with a stored JWT (`E2E_EXPECT_AUTH_MODE=jwt`) the user stays until a request
fails, and the spec skips. The `e2e-auth` job runs it in the cookie suite against the API as
nest-server-starter ships it (from nest-server 12.16.0 `/iam/features` reports `jwt: false` there) with
`E2E_SESSION_CASE=no-jwt`, which makes the spec fail when that API reports JWT on after all. It runs once
more against an API with JWTs switched on next to the cookie (scenario 5), where the app stores a JWT and
the reload signs the visitor out all the same. Against an older API, switch the plugin off for the
`no-jwt` case yourself:

```bash
NSC__BETTER_AUTH__JWT__ENABLED=false PLAYWRIGHT=true pnpm run start:e2e:dist
```

### Session cookie by default (`auth-cookie-default.spec.ts`)

Since ng-base 22.3.0 the session cookie is the default and the JWT the API's opt-in: the app asks `GET /iam/token`
only when `GET /iam/features` reports `jwt: true`. Against an API that reports `jwt: false` the spec registers a user
and checks that no `/iam/token` request went out, that no token cookie (`lt-jwt-token`, `<prefix>-jwt-token`) exists
and that the auth state names `authMode: cookie`. It then plants a JWT-shaped `lt-jwt-token`, as a returning visitor
from before brings it along, reloads `/app` and expects the cookie gone while the visitor stays signed in. Red with
ng-base 22.2.2 (the stale cookie stays), green with 22.3.0. It skips against an API that reports JWT on, except with
`E2E_SESSION_CASE=no-jwt`, which the `e2e-auth` job sets for its cookie suite: there it fails instead.

### Sign-in codes by e-mail (`auth-two-factor-otp.spec.ts`)

nest-server 12.20.1 can mail a sign-in code as the second factor (`betterAuth.twoFactor.otp`), off unless configured.
Switch it on in the environment of the start command:

```bash
NSC__BETTER_AUTH__TWO_FACTOR__OTP__ENABLED=true PLAYWRIGHT=true npm run start > /tmp/nest-server.log 2>&1 &
```

Check it with `curl -s localhost:3000/iam/features`: `twoFactorMethods` lists `otp`. The spec skips without it. It
turns the code on in `/app/settings/security` (backup codes in the answer appear in the dialog), signs out, has the
code sent on `/auth/2fa`, is refused with a wrong code and gets in with the right one, and checks that a user with an
authenticator app is offered no code by e-mail (nest-server mails them none). The codes come from the API log, like
the verification links: a local API without SMTP prints `[TWO-FACTOR CODE] User: <masked>, UserKey: <16 hex>, Code:
<digits>`, and `findTwoFactorCodes()` matches the `UserKey`.

With both methods on, the security page names its buttons "Mit Authenticator-App aktivieren" and "Per E-Mail-Code
aktivieren" instead of "2FA aktivieren". `auth-lifecycle` and `auth-feature-order` take the name from
`totpEnableButtonName(features)` (`helpers/sign-in.ts`), so the whole suite runs against such an API as well.

## Configuration scenarios

The suite detects the live configuration via `GET /iam/features` and adapts — it skips steps
that do not apply. For full coverage, run it against all five. Restart the backend after each
config change.

The auth mode is the one thing `GET /iam/features` does not tell: its `jwt` reports nest-server's
JWT plugin. From nest-server 12.16.0 the plugin follows `!cookies` by default, but an API can still run it next to
the session cookie (`betterAuth.jwt: true`), and up to 12.15.x it was on in cookie mode too. The switch is the top-level `cookies` option (not
`betterAuth.cookies`), `NSC__COOKIES=false` in the environment. Set `E2E_EXPECT_AUTH_MODE`
(`cookie` | `jwt`) for the run: the lifecycle spec then checks the `authMode` the app adopted after
sign-in, and the banner names the scenario.

### Scenario 1 — Zero config (everything enabled, cookies)

Default `nest-server-starter` config, no changes needed. `E2E_EXPECT_AUTH_MODE=cookie`. From nest-server 12.16.0
`/iam/features` reports `jwt: false` here, and the app keeps the session cookie only (ng-base 22.3.0).

Expected features: `emailVerification=true`, `signUpChecks=true`, `twoFactor=true`, `passkey=true`, and
`jwt=false` from nest-server 12.16.0

### Scenario 2 — Cookies, no verification or checks

```ts
betterAuth: {
  emailVerification: false,
  signUpChecks: false,
}
```

`E2E_EXPECT_AUTH_MODE=cookie`. Expected features: `emailVerification=false`, `signUpChecks=false`, and `jwt=false`
from nest-server 12.16.0.

Effect: no terms checkbox, no verification step, direct login after registration.

### Scenario 3 — JWT mode, everything else enabled

```ts
cookies: false,
```

or `NSC__COOKIES=false` in the environment of the start command. `E2E_EXPECT_AUTH_MODE=jwt`. This is the JWT
opt-in; from nest-server 12.16.0 `cookies: false` switches the JWT plugin on by default, so `/iam/features` reports
`jwt: true`.

Effect: sign-in returns a JWT in the body and sets no cookie; the app sends it as bearer header.
Until nest-server 12.7.0 the API answers CORS with a wildcard in this mode, which browsers refuse for
the app's credentialed cross-origin requests: run the app same-origin through its `/api` proxy
(`NG_PUBLIC_API_PROXY=true`). The `e2e-auth` job in `.github/workflows/test.yml` runs the whole suite
twice, in scenario 1 and then in scenario 3 (proxy) against the same database, three specs in scenario 5
between them, and at the end `auth-two-factor-otp.spec.ts` against the API with sign-in codes by e-mail (section
"Sign-in codes by e-mail" above).

Steps 4 and 7 switch 2FA on and off. Since nest-server 12.11.0 a JWT is bound to its session, and
both switches replace the session, so after each one the spec asks `GET /iam/get-session` with the
bearer from the app's token cookie alone (`lt-jwt-token` by default, renamed by
`NG_PUBLIC_COOKIE_PREFIX`), from Playwright's `request` fixture without the browser's cookies.
The Better-Auth routes the API forwards set a session cookie in the JWT mode too, and a request
through the browser context would be answered through it. The check needs ng-base 22.1.3 and
nest-server 12.11.1: with ng-base 22.1.2 step 7 fails (measured 2026-11-25). In the cookie mode both
steps ask with the session cookie.

### Scenario 4 — JWT mode, no verification or checks

```ts
cookies: false,
betterAuth: {
  emailVerification: false,
  signUpChecks: false,
}
```

`E2E_EXPECT_AUTH_MODE=jwt`, same-origin as in scenario 3.

### Scenario 5 — Cookies with JWTs switched on (opt-in)

```ts
betterAuth: {
  jwt: true,
}
```

or `NSC__BETTER_AUTH__JWT__ENABLED=true` in the environment of the start command. `E2E_EXPECT_AUTH_MODE=cookie`.
Expected features: `jwt=true` next to the defaults of scenario 1. This is the opt-in of nest-server 12.16.0 and later
for a client on another site or a native app; up to 12.15.x every cookie API ran like this.

Effect: the visitor is still signed in by the session cookie, and after the sign-in the app also fetches a JWT from
`GET /iam/token` and keeps it in `lt-jwt-token`. The `e2e-auth` job runs `auth-lifecycle`, `auth-sign-out-race` and
`auth-session-ended` in this scenario, after the cookie suite and with the same database, and checks first that
`/iam/features` reports `jwt: true`.

## Running all five (for an agent or CI)

For each scenario:

1. Edit the config path for your backend option (scenario 3 also works with `NSC__COOKIES=false`
   in the environment of the start command instead, scenario 5 with `NSC__BETTER_AUTH__JWT__ENABLED=true`).
2. Restart the backend:
   ```bash
   pkill -f "nest-server" 2>/dev/null
   cd <backend-path> && PLAYWRIGHT=true pnpm run start:e2e:dist > /tmp/nest-server.log 2>&1 &
   ```
3. Wait until it answers: `curl -s http://localhost:3000/ > /dev/null`
4. Run: `E2E_EXPECT_AUTH_MODE=<cookie|jwt> npx playwright test tests/e2e/auth-lifecycle.spec.ts`
   (JWT scenarios with `NG_PUBLIC_API_PROXY=true`)
5. Read the configuration banner in the output to confirm which scenario was detected:
   ```
   ╔═════════════════════════════╗
   ║  Szenario X: <description>  ║
   ╚═════════════════════════════╝
   ```
6. **Restore the config to its original state** once all five have run.

## Locator conventions

Prefer accessible-name locators — `getByRole('textbox', { name: … })`, `getByLabel(…)`. They
describe the field the way a user and a screen reader find it, and they survive markup changes.

**Never assert on a generated `for` or `id` value.** Generated ids are neither stable across
renders nor meaningful; the accessible name is what a user and a screen reader rely on.

## Test data

`resetTestData(email)` removes a user and everything Better Auth hung off it — sessions,
accounts, verifications, passkeys, 2FA rows — plus the user's AI settings (`aiUserSettings`) and AI prompts (`aiPrompts`, by `ownerId`). Without it an auth suite starts failing on its
_second_ run rather than its first.

It deletes by exact email match and refuses anything that is not an `@test.com` address, and it
refuses a non-loopback `MONGO_URI` unless `E2E_ALLOW_REMOTE_DB=true` is set explicitly. Use
`generateTestUser()` from `@lenne.tech/ng-base/testing` to get a correctly namespaced,
per-run-unique address.

`grantAdminRole(email)` gives such a user the admin role (`users.roles`), under the same two
guards. A test user cannot grant itself a role through the API, so this is the suite's only way to
an admin besides the setup. The app reads the roles at sign-in: sign in again after the call, against
an API started with `PLAYWRIGHT=true` (see "Backend options"), whose role cache would otherwise hide
the new role for 15 seconds. `auth-admin-role.spec.ts` uses it to walk `/app/admin` without and with
the role, and fails on any request to `/iam/admin/*` (ng-base keeps Better Auth's admin client plugin
off, because nest-server serves no admin routes); `admin-system.spec.ts` uses it for the System
page's error state.