> Source of the following rules: Angular CLI 22.3.2, `ng new --ai-config=claude-code` (the `@schematics/angular` AI rules file), © Google LLC, MIT License. Kept verbatim; the lenne.Tech rules follow below the line.

You are an expert in TypeScript, Angular, and scalable web application development. You write functional, maintainable, performant, and accessible code following Angular and TypeScript best practices.

## TypeScript Best Practices

- Use strict type checking
- Prefer type inference when the type is obvious
- Avoid the `any` type; use `unknown` when type is uncertain

## Angular Best Practices

- Always use standalone components over NgModules
- Must NOT set `standalone: true` inside Angular decorators. It's the default in Angular v20+.
- Do NOT set `changeDetection: ChangeDetectionStrategy.OnPush` explicitly. `OnPush` is the default in Angular v22+.
- Use signals for state management
- Implement lazy loading for feature routes
- Do NOT use the `@HostBinding` and `@HostListener` decorators. Put host bindings inside the `host` object of the `@Component` or `@Directive` decorator instead
- Use `NgOptimizedImage` for all static images.
  - `NgOptimizedImage` does not work for inline base64 images.

## Accessibility Requirements

- It MUST pass all AXE checks.
- It MUST follow all WCAG AA minimums, including focus management, color contrast, and ARIA attributes.

## Components

- Keep components small and focused on a single responsibility
- Use `input()` and `output()` functions instead of decorators
- Use `model()` for two-way bound properties with `[(prop)]` syntax instead of pairing `input()` with `output()`
- Use `computed()` for derived state
- Use `linkedSignal()` for state derived from multiple reactive sources that must stay synchronized
- Prefer inline templates for small components
- Prefer Signal Forms (`@angular/forms/signals`) for new forms. They are stable in Angular v22+ and provide signal-based state, type-safe field access, and schema-based validation
- When not using Signal Forms, prefer Reactive forms instead of Template-driven ones
- Do NOT use `ngClass`, use `class` bindings instead
- Do NOT use `ngStyle`, use `style` bindings instead
- Do NOT import `CommonModule`, import only the directives and pipes the template uses, such as `AsyncPipe` or `DatePipe`
- When using external templates/styles, use paths relative to the component TS file.

## State Management

- Use signals for local component state
- Use `computed()` for derived state
- Keep state transformations pure and predictable
- Do NOT use `mutate` on signals, use `update` or `set` instead

## Templates

- Keep templates simple and avoid complex logic
- Use native control flow (`@if`, `@for`, `@switch`) instead of `*ngIf`, `*ngFor`, `*ngSwitch`
- Use the async pipe to handle observables
- Do not assume globals like (`new Date()`) are available.

## Services

- Design services around a single responsibility
- Prefer the `@Service` decorator over `@Injectable({providedIn: 'root'})` for new singleton services (Angular v22+)
- Use the `inject()` function instead of constructor injection

---

# ng-base-starter

Starter template for Angular 22 applications on the lenne.Tech stack: SSR with `@angular/ssr`, Tailwind 4,
`@lenne.tech/ng-base`, a nest-server-starter backend. `lt fullstack init --frontend angular` and
`lt frontend angular` copy it into `projects/app`. The Nuxt counterpart is nuxt-base-starter; routes, pages, UX
rules and the backend contract are the same.

`CLAUDE.md` and `AGENTS.md` carry the same text (Claude Code reads the first, Codex and other agents the second).
`tests/unit/agent-docs-contract.test.ts` keeps them identical.

## Framework mode (npm vs. vendor): read first

The app consumes `@lenne.tech/ng-base` in one of two modes. Detect it:

- **vendor mode** if `src/core/VENDOR.md` exists: ng-base's library tree is copied into `src/core/` as project code
  (no npm dependency). From ng-base 22.2.0 its entry points are listed in `src/core/ng-base.exports.json` (the
  library's `package.json#exports`, verbatim; keep the file, a sync derives the mapping from it). A core vendored from
  22.0.x or 22.1.x has one `ng-package.json` per entry point instead, until its next sync. `tsconfig.json` gets one
  `paths` entry per entry point, each pointing at that entry's source (`@lenne.tech/ng-base` →
  `src/core/src/public-api.ts`, `@lenne.tech/ng-base/auth/provide` → `src/core/auth/provide/src/public-api.ts`), so
  imports look the same in both modes. Read framework code from `src/core/`.
- **npm mode** otherwise: the framework is the `@lenne.tech/ng-base` dependency (pinned in `dependencies`).

In vendor mode, `src/core/` mirrors upstream. Edit it **only** for changes useful to every consumer, and record them
in `src/core/VENDOR.md`; project-specific code stays outside `src/core/`.

## Tech stack

| Concern       | Choice                                                                                                            |
| ------------- | ----------------------------------------------------------------------------------------------------------------- |
| Framework     | Angular 22 (standalone, zoneless, OnPush by default, signals)                                                     |
| Rendering     | SSR via `@angular/ssr` (`AngularNodeAppEngine`, Express), render mode per route in `src/app/app.routes.server.ts` |
| Styling       | Tailwind CSS 4 (`@tailwindcss/postcss`, CSS-first `@theme` in `src/styles.css`), class-based dark mode            |
| UI            | `@lenne.tech/ng-base/ui` (Spartan-based components, toast, dialogs, color mode), `@ng-icons` + Lucide             |
| Forms         | Signal Forms (`@angular/forms/signals`) + Valibot via `validateStandardSchema`                                    |
| API client    | `@hey-api/openapi-ts` with `@hey-api/client-angular` and the `@angular/common` plugin (`httpResource`)            |
| Auth          | Better Auth through `@lenne.tech/ng-base/auth` (session cookie, JWT only as API opt-in, social providers / SSO)   |
| Tests         | Vitest (`ng test` for specs next to the code, plain Vitest for `tests/unit/`), Playwright E2E                     |
| Lint / format | oxlint (all TypeScript, type-aware), angular-eslint (templates only), oxfmt                                       |

## Structure

```
src/
  main.ts, main.server.ts       browser and server bootstrap
  server.ts                     Express server: security headers, HTML no-cache, build identity, robots/sitemap/llms.txt,
                                NG_* runtime config, Angular engine (also the dev server's request handler)
  server/                       pure server helpers (unit-tested in tests/unit/server/)
  index.html, styles.css
  app/
    app.ts, app.config.ts, app.config.server.ts, app.routes.ts, app.routes.server.ts
    shared/                     cross-feature code (runtime config, small utilities)
    <feature>/                  one folder per feature area (home, auth, dashboard, settings, admin, ai, ...)
  api-client/                   generated by `pnpm run generate-types` (never edit by hand)
  core/                         vendored ng-base (vendor mode only)
scripts/                        build, dev, check chain, type generation (plain Node, no install needed)
tests/unit/                     tooling and contract tests (plain Vitest, Node)
tests/e2e/                      Playwright specs and helpers (against a real nest-server-starter)
```

Organise by **feature**, never by type (no `components/`, `services/` folders). One concept per file.

## Commands

| Command                         | What it does                                                                                                      |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `pnpm run dev`                  | `ng serve` on port 3001 (refuses a busy port), dev proxy `/api/*` and `/iam/*` → `NG_API_URL`, loads `.env`       |
| `pnpm run build`                | production build into `NG_OUTPUT_DIR` (default `.output`) plus the shim `.output/server/index.mjs`                |
| `node .output/server/index.mjs` | the built server (`PORT`, default 3001, the image sets 3000; `HOST`)                                              |
| `pnpm test`                     | `ng test` (specs in `src/`) and Vitest (`tests/unit/`)                                                            |
| `pnpm run test:e2e`             | Playwright against API :3000 and app :3001 (see `docs/e2e-auth.md`)                                               |
| `pnpm run check`                | the full gate: install, audit, suppressions, overrides, peers, format, lint, tests, build, typecheck, server boot |
| `pnpm run generate-types`       | regenerate `src/api-client/` from `${NG_API_URL}/api-docs-json`                                                   |
| `pnpm run check:baseline`       | compare with a fresh `ng new` of the pinned Angular CLI; run after every `ng update`                              |

Run `pnpm run check` before every commit and fix every error and every warning (`lint` fails on warnings), also the
ones you did not cause.

### Ports are part of the backend contract

API **3000**, app **3001**. The API's local defaults trust exactly `http://localhost:3001`; another port fails 2FA and
passkeys with `403 INVALID_ORIGIN`, unless the API gets `APP_URL`/`BASE_URL` (what `lt dev up` does). `pnpm run dev`
refuses a busy port instead of moving. Under `lt dev up` use the URLs it prints (`https://<slug>.localhost`), never
`localhost:3000`/`3001`.

### `generate-types` never guesses an API URL (DEV-2802)

`scripts/generate-types.mjs` takes the URL from the shell's `NG_API_URL` or `<repo-root>/.lt-dev/.env` and fails
otherwise; it refuses an URL that belongs to another `lt dev` project. Backend DTO types come only from
`src/api-client/types.gen.ts`, never written by hand. Use the generated `…Resource()` functions for GET requests
(they stay idle without an options factory: `xResource(() => ({}))`), and the SDK or `…Request()` functions for
mutations.

## Runtime configuration (`NG_*`, nothing baked into the bundle)

The SSR server reads every value per request from the environment (`ltAngularRequestHandler` from
`@lenne.tech/ng-base/server` in `src/server.ts`) and writes the public half into each HTML response as
`<script id="ng-runtime-config" type="application/json">`, client-rendered routes included. Read it in code through
`inject(LT_RUNTIME_CONFIG)` (`@lenne.tech/ng-base`); API URLs come from `LtApiUrlService` (server: `NG_API_URL`,
browser: `NG_PUBLIC_API_URL` or the `/api` proxy). Starter values beside ng-base's go through `extend` in
`src/server.ts` (e.g. `plausibleApiHost`).

| Variable                                                             | Scope           | Meaning                                                                                  |
| -------------------------------------------------------------------- | --------------- | ---------------------------------------------------------------------------------------- |
| `NG_PUBLIC_SITE_URL`                                                 | public          | canonical URL, origin of auth mail links, extra allowed SSR host. Required in production |
| `NG_PUBLIC_API_URL` / `NG_API_URL`                                   | public / server | API URL for the browser / for SSR                                                        |
| `NG_PUBLIC_API_PROXY`                                                | public          | browser calls go through `/api` (classic local mode)                                     |
| `NG_PUBLIC_APP_ENV`                                                  | public          | stage label; non-`production` is noindex, `local` adds the no-SMTP hint on verify-email  |
| `NG_PUBLIC_APP_COMMIT` (fallback `APP_VERSION_COMMIT`)               | public          | build identity for `/app/admin/system`                                                   |
| `NG_PUBLIC_APP_BUILD` (fallback `APP_VERSION_BUILD`)                 | public          | build number: the version reads `<Major>.<Minor>.<Build>` on `/app/admin/system`         |
| `NG_PUBLIC_STORAGE_PREFIX`, `NG_PUBLIC_COOKIE_PREFIX`                | public          | storage namespace, backend cookie prefix                                                 |
| `NG_PUBLIC_PLAUSIBLE_API_HOST`                                       | public          | analytics host; empty means no tracker at all                                            |
| `NG_PUBLIC_AUTH_SILENT_PROVIDER`                                     | public          | social provider of the silent sign-in on the login page (e.g. `microsoft`); empty: off   |
| `NG_ALLOWED_HOSTS`                                                   | server          | extra host names the SSR engine accepts (Angular answers 400 to any other `Host`)        |
| `NG_TRUST_PROXY_HEADERS`                                             | server          | proxy headers SSR trusts (default `x-forwarded-host,x-forwarded-proto`); others dropped  |
| `NG_PUBLIC_LT_BUG_ENABLED`                                           | public          | bug.lt reporter on/off per stage; default: on outside production, off without a stage    |
| `NG_LINEAR_API_KEY`, `NG_LINEAR_TEAM_NAME`, `NG_LINEAR_PROJECT_NAME` | server          | Linear target of the bug.lt reports (`ltBugReport()` in `src/server.ts`)                 |

Never read `process.env` in app code, and never add Angular `environment.ts` files: one image runs on every stage.

## Additions to the Angular best practices above

The block above is the Angular CLI's own rules file (`ng new --ai-config`), kept verbatim;
`tests/unit/agent-docs-contract.test.ts` compares it with the pinned CLI version. On top of it, in this stack:

- File names follow the 2025 style guide: `login-page.ts`, `login-page.html`, `login-page.spec.ts` (no `.component`),
  templates in their own `.html` file as `ng generate component` creates them.
- Organise by feature area, never by type; one concept per file.
- Data loading with resources (`httpResource`, the generated `…Resource()`, `resource()`); keep a resource in the
  component that uses it, share it through a service only when several components need it. Branch the template on
  `isLoading()`, `hasValue()` and `error()`.
- Signal Forms with the Valibot schemas of the feature (`validateStandardSchema`), German messages.
- Lazy routes (`loadComponent`/`loadChildren`) with German route titles.
- Never touch browser globals during SSR (`window`, `document`, `localStorage`): inject `DOCUMENT`, check
  `isPlatformBrowser`, or use `afterNextRender`.
- No `console.log`, `info` or `debug`: `no-console` allows `console.warn` and `console.error` only. An error worth
  reporting also goes to `LtBugReportService.reportError()` (`@lenne.tech/ng-base/bug`, bug.lt where the reporter is
  on). The E2E run log goes through `runLog()` (`tests/e2e/helpers/run-log.ts`).
- No `any`, in tests neither: the generated API types, or `unknown` with a narrowing check. No `@ts-ignore` or
  `@ts-nocheck`; a `@ts-expect-error` only with its reason.

## Styling

Tailwind utility classes in templates only, no component style files, semantic colour tokens only (`bg-primary`,
`text-muted`, never raw palette colours in feature code). Dark mode is the `.dark` class on `<html>`.

`src/styles.css` imports ng-base's `ui/styles/core.css` plus one `ui/styles/components/<name>.css` per Helm or lt
component the templates use (not the full `theme.css`, which would cost the initial-bundle budget). Using a new
component means adding its import; `tests/unit/styles-contract.test.ts` names the missing one.

Dialogs and other overlays: `provideLtUiOverlayDefaults()` sits in the `providers` of `SlimLayout` and `DefaultLayout`
(not in `app.config.ts`, which would pull the UI library into the initial bundle), so toasts show above open dialogs.

## Authentication rules (carried over 1:1 from the Nuxt template)

1. Every backend error on an auth page goes through the error translation (`#LTNS_xxxx` markers); test the input
   first, never `translate(x) || 'fallback'`.
2. Classify Better Auth errors by `error.code`, never by HTTP status. Reset page: dead link (`INVALID_TOKEN`,
   `TOKEN_EXPIRED`, `USER_NOT_FOUND`) → persistent alert with "request new link"; input errors at the field;
   everything else (429, 5xx, network) → "try later".
3. Passwords are SHA-256 hashed in the client before sign-in, sign-up, change/reset, 2FA and system setup, so the
   client `minLength(8)` is the only length rule.
4. `redirectTo`/`callbackURL` are absolute app URLs built from `NG_PUBLIC_SITE_URL`, never relative and never from
   `location` on the server.
5. No `callbackURL` when verifying an e-mail token (the endpoint would answer 302 instead of JSON).
6. `?redirect=` survives login → 2FA → verify-email and is validated (`safeRedirectTarget`: single-slash path only).
7. Forgot-password confirms without revealing whether an account exists.
8. Resend cooldowns use `resendCooldownSeconds` from `GET /iam/features`.
9. Focus moves to the success heading when a form is replaced; dead links get persistent alerts, not toasts.
10. `LTNS_0023` (e-mail not verified) on sign-in → `/auth/verify-email` with the address prefilled.
11. Setup: never show the form while `httpInitEnabled === false`; re-read the status after a 403. With the HTTP init
    closed, `ltSystemSetupGuard` does not redirect (`/` and the login stay reachable): whoever deploys a stage without
    users opens `/auth/setup` directly to see the hint; the API's boot log names the same variables.
12. Removing the registration page does not close sign-up: `POST /iam/sign-up/email` stays open on the API, and
    anybody can create an account with a plain request. A project without self sign-up sets
    `betterAuth.emailAndPassword.disableSignUp: true` in the API's config (from nest-server 12.3.0 this covers social
    providers too). `GET /iam/features` then reports `signUpEnabled: false`: the login page hides its "Registrieren"
    link and `/auth/register` sends the visitor to the login.
    The login page offers only the sign-in methods `/iam/features` reports, and only an explicit `false` takes one
    away (an API before nest-server 12.11.0 does not report `emailAndPassword`). `emailAndPassword: false` (an API
    that signs in through providers alone) means no form, no "Passwort vergessen?", no "Registrieren", and
    `/auth/register` sends the visitor to the login, in the browser so the toast arrives; `passkey: false` means no
    passkey button; with no method left the page shows "Anmeldung nicht möglich". 12.11.0 reports `passkey: false` and
    `twoFactor: false` together with `emailAndPassword: false` unless the API keeps a factor on. The server fetches
    the features before it renders, so the server HTML already shows the right methods.
    The other pages follow the same answer, again only on an explicit `false`: `/auth/forgot-password`
    (`emailAndPassword`) goes to the login with a toast, replacing the history entry, as `/auth/register` does;
    `/app/settings/security` leaves out two-factor authentication (`twoFactor`) and passkeys (`passkey`, without
    asking for the passkey list), with a hint when neither is left; `?error=account_not_linked` points at the provider
    used before instead of "wie bisher"; `/auth/setup` keeps its form (`POST /system-setup/init` wants a password)
    and says that the first admin signs in through a provider whose account carries the same address. Better Auth
    links that account only when the provider reports the address as verified: GitHub does, Microsoft Entra ID with
    the optional ID token claim `verified_primary_email`. Never recommend
    `betterAuth.options.account.accountLinking.trustedProviders` for that: it skips the provider's check, and an Entra
    tenant admin who sets a user's `mail` to the admin's address signs in as the admin ("nOAuth").
    `setup-page.spec.ts` fails when the hint names it. `emailVerified: true` from a provider's `mapProfileToUser` opens
    the same gap (Better Auth spreads it over the provider's check), so never suggest that either. The setup password
    is a dormant credential that signs the admin in once e-mail and password are switched on: a long random value,
    not kept.
13. Sign-in through a social provider (`src/app/auth/social-*.ts`, port of nuxt-base-starter #58). The provider is
    configured in the API (`betterAuth.socialProviders.<id>`, redirect URI `<API URL>/iam/callback/<id>`, app origin in
    `trustedOrigins`); `GET /iam/features` lists it in `socialProviders` and the login page shows a button for it.
    - `callbackURL` (`/auth/callback?redirect=…`) and `errorCallbackURL` (`/auth/login?redirect=…`) are built with
      `appUrl()` from a fixed path and `safeRedirectTarget()`, never from the raw query.
    - `/auth/callback` (no `ltAuthGuard`) goes on only when `validateSession()` is true AND
      `LtAuthStateService.readState()` finds the user in the `lt-auth-state` cookie, where a reload reads it; otherwise
      `clearUser()` (`guestGuard` reads the user from memory and would send the visitor on) and
      `/auth/login?error=session_missing&redirect=…`. Reached with `error`, the login page never tries silently, so a
      refused cookie cannot loop.
    - `?error=` is read once, mapped to a fixed German text (`socialSignInError()`, shown as `lt-notice` with
      `role="alert"`) and removed from the URL. `login_required`, `interaction_required`, `consent_required` and
      `account_selection_required` show the form without a message (OIDC Core 3.1.2.6); unknown codes are named only
      when they match `^[A-Za-z0-9_]{1,64}$`. Never render `error_description` or any other query text:
      `signInErrorTextGuard` (on the login route after `guestGuard`) removes it before rendering, a 302 on the server.
    - Silent attempt (`NG_PUBLIC_AUTH_SILENT_PROVIDER`, opt-in): `prompt=none`, once per tab ("attempted" mark in
      `sessionStorage`), never after "Abmelden" in any tab until the next completed sign-in ("signed out" mark in
      `localStorage`). The mark is set and read back before the request; blocked storage means no attempt. With the
      setting the server renders "Anmeldung wird geprüft …" and the card `hidden`; the form appears once a mark, blocked
      storage, a provider list without the provider, a failed `/iam/features` or three seconds without an answer rule
      the attempt out. A page restored from the back/forward cache frees buttons and form.
    - Every new sign-out call site sets `markSignedOut()` before signing out (`tests/unit/auth/sign-out-marks.test.ts`
      finds them); every new way to complete a sign-in calls `clear()` (password, passkey, 2FA, callback do).

Route guards read the client-writable `lt-auth-state` cookie and are **UI gates only**; authorization is the API's job.
Admin check: `roles` contains `admin` or `role === 'admin'`.

## Security

- Security headers, HTML `Cache-Control: private, no-cache` + `Vary: Cookie`, `X-Robots-Tag` for `/app`, `/auth`,
  `/admin`: `src/server.ts`. No Content-Security-Policy by design (see `docs/security-headers.md`).
- Behind the reverse proxy SSR trusts `X-Forwarded-Host` and `X-Forwarded-Proto` by default
  (`src/server/proxy-headers.ts`). Angular checks the forwarded host against the allowed hosts like `Host` (400
  otherwise); the other forwarded headers are dropped.
- Compression happens in this server, nothing in front of it compresses (`src/server/compression.ts`): `pnpm run build`
  writes `.br`/`.gz` copies of JavaScript, CSS and SVG, and HTML is compressed per request only where it can hold no
  secret. A cookie other than the display settings, `/app`, `/auth`, `/admin` or a token in the query means uncompressed
  (BREACH). A public page with a secret in its PATH (`/invite/<token>`) has to be excluded in `isPublicHtmlRequest()`;
  never put a compressing middleware in front of the whole app.
- Overrides and audit suppressions live in `pnpm-workspace.yaml`, each with its reason, measurement and delete
  condition. Targets are fixed versions. `check-overrides`/`check-suppressions` (part of `check`) fail an entry that
  stopped being load-bearing.

## Tests

- TDD: write the failing test first.
- Component and service specs next to the code (`*.spec.ts`, `ng test`); tooling and contract tests in `tests/unit/`.
- E2E with Playwright against a real nest-server-starter, one worker (WebAuthn virtual authenticator), German locale.
  E2E/CI always set an explicit `NODE_ENV` that has a block in the API's `src/config.env.ts` (`e2e`); verification
  links are read from the API log, which only local/ci/e2e environments print.
- `tests/e2e/helpers/auth-backend.ts` deletes test users directly in MongoDB and refuses any non-loopback URI
  (`LOOPBACK_URI`, identical to the Nuxt template; `E2E_ALLOW_REMOTE_DB=true` only in CI).

## Versioning of this template

The starter follows ng-base, release for release (owner rule, Kai, 2026-11-07, the same as nest-server-starter's):

1. **Same number.** `version` in `package.json` equals the exactly pinned `@lenne.tech/ng-base` version.
2. **Every ng-base version gets its starter version.** Each ng-base version published to npm is followed by a starter
   release with that number, also when the bump is the only change: the commit that pins it raises `version` with it,
   the release commit `chore(release): X.Y.Z` adds the CHANGELOG section, then tag `vX.Y.Z` and the GitHub release.
3. **Nothing else changes the version.** Starter changes between two ng-base releases are committed to `main` with a
   normal message and leave `version` as it is: no patch bump, no starter-only release, no tag. They ship with the
   next ng-base release.

A migration guide for a starter-only change is written with that change as `migration-guides/next-<topic>.md`, because
its number is not known yet. The commit that raises `version` for the release it ships in renames it to
`<version>-<topic>.md`, and the release commit links it in the changelog section. `tests/unit/next-guides.test.ts` (part
of `check`) fails while `version` is ahead of CHANGELOG.md and a `next-` guide is still there.

One exception predates the rule: v22.0.3 pins ng-base 22.0.2. ng-base skipped 22.0.3 for it, and from 22.0.4 on both
carry the same number.

The rule does **not** apply to projects generated from this starter: they carry their own version and upgrade ng-base
on their own schedule, so the two fields differ there by design. `tests/unit/starter-version.test.ts` (part of
`check`) fails when `version` and the pin differ, and runs only where `origin` is `lenneTech/ng-base-starter`: a
generated project starts without the starter's `.git` (the same test as the Nuxt template's
`scripts/starter-version.test.mjs`).

## Angular CLI MCP

`.mcp.json` registers the project's own Angular CLI as MCP server (`npx ng mcp`, the pinned version, no registry
lookup on start): best practices, documentation search, `ai_tutor`, zoneless/OnPush migration. Prefer it for Angular
API questions over memory.