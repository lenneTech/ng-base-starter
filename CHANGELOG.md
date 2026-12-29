# Changelog

All notable changes to this project are documented in this file. The 14.x line (Angular 14, `@nguniversal`, Bootstrap) ends
with version 14.34.0 at commit `7b85967` (last tag `v14.0.1`); its history stays in Git.

### [22.3.7](https://github.com/lenneTech/ng-base-starter/compare/v22.3.6...v22.3.7) (2026-12-29)

### Highlights for adopters

- **Text colour classes on icons take effect** (`@lenne.tech/ng-base` 22.3.7). `<ng-icon class="text-destructive">` kept the colour of the surrounding text. Apps take the library over as is with `"@lenne.tech/ng-base": "22.3.7"` and `pnpm install`; look once at icons that carry a colour class, because they may show it for the first time.
- **The verify-email page recognises the expired link of an address change.** It reported "E-Mail gesendet" although the API sends no mail for such a link. Now it asks to start the change again. Concerns only apps whose API switches on Better Auth's `user.changeEmail` and runs nest-server 12.24.6 or newer; an app generated earlier takes over the files named in the guide: [22.3.7-verify-email-address-change.md](migration-guides/22.3.7-verify-email-address-change.md).

### Bug Fixes

- **auth:** say when a verification link belongs to an address change ([e35b3db](https://github.com/lenneTech/ng-base-starter/commit/e35b3db9568bb3579f72afbc7726a04a74c45723))

### Build System

- **deps:** pin @lenne.tech/ng-base 22.3.7 ([474243a](https://github.com/lenneTech/ng-base-starter/commit/474243a4656a4e2d55954fe13056773c19d620ff))

### [22.3.6](https://github.com/lenneTech/ng-base-starter/compare/v22.3.5...v22.3.6) (2026-12-29)

### Highlights for adopters

- **The AI prompt form asks before unsaved input is lost.** A link, the back button, "Abmelden" or the pencil of another prompt threw away what was typed. Now the user can stay, discard or save, and signing out asks while "save" still works. An app generated earlier takes over the files named in the guide, and an E2E test of its own that leaves the page with text in the form has to answer the question: [22.3.6-unsaved-changes.md](migration-guides/22.3.6-unsaved-changes.md).
- **`LtUnsavedChangesRegistry.confirmLeave()`** (`@lenne.tech/ng-base` 22.3.6) asks for every open form before signing out. Apps take the library over as is with `"@lenne.tech/ng-base": "22.3.6"` and `pnpm install`.

### Features

- **settings:** ask before unsaved input in the AI prompt form is lost ([e31c38e](https://github.com/lenneTech/ng-base-starter/commit/e31c38ed72294821fed13fe4570cd1a5eee33133))

### Build System

- **deps:** pin @lenne.tech/ng-base 22.3.6 ([38f0d38](https://github.com/lenneTech/ng-base-starter/commit/38f0d3843a7af82d69f5a8c288b21dbcec65f233))

### [22.3.5](https://github.com/lenneTech/ng-base-starter/compare/v22.3.4...v22.3.5) (2026-12-28)

### Highlights for adopters

- **Deleting a passkey or an AI prompt asks first.** Both were gone on the first click; without another way to sign in, a deleted passkey locks the user out. An app generated earlier takes over the two pages named in the guide, and an E2E test of its own that deletes a passkey has to answer the question: [22.3.5-confirm-deletions.md](migration-guides/22.3.5-confirm-deletions.md).
- **The backup codes dialog says when copying failed.** When the browser refused the copy, or the page ran without HTTPS, "Codes kopieren" did nothing visible. Now an error asks the user to copy the codes by hand. An app generated earlier takes over `copy()` in `src/app/settings/backup-codes-dialog.ts`.
- **A question before unsaved input is lost** (`@lenne.tech/ng-base` 22.3.5), for pages that switch it on with `injectLtUnsavedChanges()` and `ltUnsavedChangesGuard`; no page of this starter does so yet. `LtOverlayService.choose()` asks a question with three answers. Apps take the library over as is with `"@lenne.tech/ng-base": "22.3.5"` and `pnpm install`.
- **Dependencies:** better-auth and `@better-auth/passkey` 1.7.32 (in step with nest-server-starter 12.24.2). Held on purpose: Playwright 1.65.2 (lt-monorepo's CI image is pinned to it), mongodb 7 (nest-server asks for `<8`), TypeScript 6.0.3 (Angular 22.3 requires `>=6.0 <6.1`).

### Features

- **settings:** ask before deleting a passkey or an AI prompt ([4393eb2](https://github.com/lenneTech/ng-base-starter/commit/4393eb270d35b74f8cc9bf7e9bcdada8140f564f))

### Bug Fixes

- **settings:** say when the backup codes could not be copied ([82df66d](https://github.com/lenneTech/ng-base-starter/commit/82df66d63ac204fbc33752c08f945882f0a02930))

### Build System

- **deps:** pin @lenne.tech/ng-base 22.3.5 ([57d0433](https://github.com/lenneTech/ng-base-starter/commit/57d04333d82cd7059cb041688439292bbf93a707))
- **deps:** better-auth and @better-auth/passkey 1.7.32 ([de13d6d](https://github.com/lenneTech/ng-base-starter/commit/de13d6d063ab51ffdec2c8cf27fa82e367f69cca))

### Tests

- **auth:** neutral example host in the app origin spec ([e160672](https://github.com/lenneTech/ng-base-starter/commit/e160672656cf6827ab1bfc3b04c49067a681339b))

### [22.3.4](https://github.com/lenneTech/ng-base-starter/compare/v22.3.3...v22.3.4) (2026-12-28)

### Highlights for adopters

- **Compressed answers from the server:** nothing compressed the app's answers before. JavaScript, CSS and SVG now go out as Brotli or gzip copies written by the build, public HTML is compressed per request: the start page's HTML, JS and CSS go from 1175 to 258 KB. Pages with a session, a token in the link or below `/app`, `/auth` and `/admin` stay uncompressed on purpose (BREACH). An app generated earlier takes over the files named in the guide: [22.3.4-text-compression.md](migration-guides/22.3.4-text-compression.md).
- **`/llms.txt` and `/.well-known/ard.json`** describe the public pages to AI assistants, in production only. The sitemap uses the same list, `PUBLIC_PAGES`; a project that extended `SITEMAP_PATHS` moves its paths there (same guide).
- **Images in the size a page shows them** (`@lenne.tech/ng-base` 22.3.4): `LtFileService.getImageUrl()` and `getImageSrcset()` point at the smaller WebP versions nest-server 12.24.1 creates with `file.imageVariants`. Apps take the library over as is with `"@lenne.tech/ng-base": "22.3.4"` and `pnpm install`.
- **Dependencies** stay as they are. Held on purpose: better-auth and `@better-auth/passkey` 1.7.31 (in step with nest-server-starter 12.24.1), Playwright 1.65.2 (lt-monorepo's CI image is pinned to it), mongodb 7 (nest-server asks for `<8`), TypeScript 6.0.3 (Angular 22.3 requires `>=6.0 <6.1`).

### Features

- **server:** compressed answers, llms.txt and ard.json ([ae3ce89](https://github.com/lenneTech/ng-base-starter/commit/ae3ce892fae511d6155a05cc43b20a5510a1ad03))

### CI/CD

- pin third-party actions, create the GitHub release with gh ([2ad7bb6](https://github.com/lenneTech/ng-base-starter/commit/2ad7bb6c145c7c8deaa96a5c5e1e1aa19e156a77))

### Build System

- **deps:** pin @lenne.tech/ng-base 22.3.4 ([b5d4993](https://github.com/lenneTech/ng-base-starter/commit/b5d4993c998a16a2ed1eb94f236f41791d96f0ba))

### [22.3.3](https://github.com/lenneTech/ng-base-starter/compare/v22.3.2...v22.3.3) (2026-12-25)

### Highlights for adopters

- **Maintenance release, no action needed:** `@lenne.tech/ng-base` 22.3.3 carries the same library code as 22.3.2. Apps take it over with `"@lenne.tech/ng-base": "22.3.3"` and `pnpm install`.
- **Dependencies:** better-auth and `@better-auth/passkey` 1.7.31 (in step with nest-server-starter 12.22.1), `@angular/cdk` 22.3.5 and a refresh within the existing ranges. Held on purpose: Playwright 1.65.2 (lt-monorepo's CI image is pinned to it), mongodb 7 (nest-server asks for `<8`), TypeScript 6.0.3 (Angular 22.3 requires `>=6.0 <6.1`).

### Build System

- **deps:** pin @lenne.tech/ng-base 22.3.3, Angular CDK 22.3.5 ([117da30](https://github.com/lenneTech/ng-base-starter/commit/117da3064c9040d6ee39622544a9bd7979c6ed2c))
- **deps:** better-auth and @better-auth/passkey 1.7.31, lockfile refresh ([7ff76a8](https://github.com/lenneTech/ng-base-starter/commit/7ff76a841e31e4083fe080e66b1de45eb144847e))

### [22.3.2](https://github.com/lenneTech/ng-base-starter/compare/v22.3.1...v22.3.2) (2026-12-23)

### Highlights for adopters

- **Sign-in codes by e-mail as the second factor** (`@lenne.tech/ng-base` 22.3.2, nest-server 12.20.1, as in the Nuxt template). With `NSC__BETTER_AUTH__TWO_FACTOR__OTP__ENABLED=true` in the API, `/app/settings/security` offers "Per E-Mail-Code aktivieren" next to the authenticator app, and `/auth/2fa` mails the code on a click. The page survives a reload while the user reads the mail. The option is off by default, and against an API without it both pages work as before. Guide: [22.3.2-two-factor-email-codes.md](migration-guides/22.3.2-two-factor-email-codes.md).
- **`lint` fails on warnings**, and on `console.info`/`debug`/`log`, an explicit `any` (tests included) and a ts-comment without a reason. Guide: [22.3.2-strict-lint-rules.md](migration-guides/22.3.2-strict-lint-rules.md).
- **The image cross-builds without emulation:** the `deps` and `builder` stages run on the build platform, and a guard fails the build when `.output` holds native binaries for another architecture. Guide: [22.3.2-docker-cross-build.md](migration-guides/22.3.2-docker-cross-build.md).
- **Security:** an override lifts semver to 7.8.6 for `@hey-api/shared` (GHSA-rfgr-cjwv-66j6, moderate), and the existing postcss-selector-parser override now also covers 6.1.5 (GHSA-67xj-gfww-g738, moderate). `pnpm audit` is red in generated projects until they take the semver override; lockfiles from starter 22.2.0 or older also need newer domutils and css-what. pnpm 11.29.1 is a security release of pnpm itself. Guide: [22.3.2-semver-override-and-tooling.md](migration-guides/22.3.2-semver-override-and-tooling.md).
- **Dependencies:** Angular 22.3.4 (CLI, build and ssr 22.3.2), oxlint 1.99.0, oxfmt 0.84.0, angular-eslint 22.9.0, jsdom 31.3.0 and a refresh within the existing ranges. Held on purpose: better-auth and `@better-auth/passkey` 1.7.29 (in step with nest-server-starter 12.20.1), Playwright 1.65.2 (lt-monorepo's CI image is pinned to it), mongodb 7 (nest-server asks for `<8`), TypeScript 6.0.3 (Angular 22.3 requires `>=6.0 <6.1`).

### Features

- **auth:** sign-in codes by e-mail as the second factor ([7878e22](https://github.com/lenneTech/ng-base-starter/commit/7878e22f42f89ab46cfd5888b83427c2a54a64f2))
- **lint:** lint fails on warnings, and on console.info/debug, any and unexplained ts-comments ([8b1213c](https://github.com/lenneTech/ng-base-starter/commit/8b1213c7d58fc55c61ea6131fc16feea26c730ae))

### Documentation

- **migration:** the cross-build check builds from the monorepo root ([331b70d](https://github.com/lenneTech/ng-base-starter/commit/331b70d91c039b3cac39fab37d85e955b7e595d5))
- **changelog:** 22.3.1 names the case it fixes ([f81aae1](https://github.com/lenneTech/ng-base-starter/commit/f81aae1cb57fb5618c440be0e12429c9e3c7a6c2))

### Build System

- **deps:** pin @lenne.tech/ng-base 22.3.2, Angular 22.3.4 and dependency maintenance ([a5653eb](https://github.com/lenneTech/ng-base-starter/commit/a5653eb21bb55541c23fc5c3445e65fe37485ea2))
- **docker:** deps and builder run on the build platform, a guard checks .output ([3a45f37](https://github.com/lenneTech/ng-base-starter/commit/3a45f37885f94b96e90e3f7e2f2c226667141ca5))
- **deps:** semver override for @hey-api/shared, pnpm 11.29.1, oxlint 1.98 and oxfmt 0.83 ([45de70f](https://github.com/lenneTech/ng-base-starter/commit/45de70ff1f58e77f2e948bb8e55f4c7091fa85b0))

### [22.3.1](https://github.com/lenneTech/ng-base-starter/compare/v22.3.0...v22.3.1) (2026-12-13)

### Highlights for adopters

- **`@lenne.tech/ng-base` 22.3.1 (PATCH):** a JWT mode against an API whose `GET /iam/features` answer carries no `jwt` flag goes back to the session cookie instead of failing every request: a 401 with a live session that `GET /iam/get-session` proves through the cookie alone deletes the JWT and goes on in cookie mode, keeping the visitor. An API that reports `jwt: true` (always the case with `cookies: false`) keeps JWT mode. nest-server setups see no change: nest-server reports the flag since it serves `/iam/features` (11.13.0), and `jwt: false` already ended a stored JWT mode in 22.3.0. Apps take it over with `"@lenne.tech/ng-base": "22.3.1"` and `pnpm install`.
- **The E2E job covers the JWT opt-in:** the cookie suite runs against the API as nest-server-starter ships it with `E2E_SESSION_CASE=no-jwt`, so `auth-session-ended` and `auth-cookie-default` fail instead of skipping when a starter API switches JWTs back on by default. The run with the JWT plugin switched off explicitly gives way to a run with JWTs switched on next to the session cookie (`NSC__BETTER_AUTH__JWT__ENABLED=true`, checked for `jwt: true`), which runs `auth-lifecycle`, `auth-sign-out-race` and `auth-session-ended`; `docs/e2e-auth.md` describes it as scenario 5. As in nuxt-base-starter 4.1.0.
- **Security:** js-yaml 4.3.3 through the existing override (GHSA-2xrw-5p2q-h55j, high, uncontrolled resource consumption in `>=4.0.0 <4.3.3`; a repository advisory that the global database and `pnpm audit` do not list yet), the same target as nest-server-starter. The parser that pulls it in, `@hey-api/openapi-ts`, is a development dependency.
- **Dependencies:** `@playwright/test` 1.65.2 (in step with lt-monorepo's `v1.65.2-noble` CI images), eslint 10.17.0, jsdom 31.2.0, postcss 8.5.35 and a refresh within the existing ranges. Held on purpose: better-auth and `@better-auth/passkey` 1.7.29 (in step with nest-server-starter 12.16.1), Playwright 1.66.0 (lt-monorepo's CI image is on 1.65.2), TypeScript 6.0.3 (Angular 22.3 requires `>=6.0 <6.1`).

### Tests

- **e2e:** the cookie suite asserts no JWT, a new run covers the JWT opt-in ([01a0d07](https://github.com/lenneTech/ng-base-starter/commit/01a0d073a849c39664f197f7cdc7154aed9c070f))

### Build System

- **deps:** pin @lenne.tech/ng-base 22.3.1, js-yaml 4.3.3 and dependency maintenance ([92d1e5b](https://github.com/lenneTech/ng-base-starter/commit/92d1e5b1fc121e90ce9e856c425c93b7aeade00b))
- **deps:** @playwright/test 1.65.2, in step with lt-monorepo's v1.65.2-noble images ([208cd69](https://github.com/lenneTech/ng-base-starter/commit/208cd699ce79195388df773b8c542ff2f1d0cb7b))

## [22.3.0](https://github.com/lenneTech/ng-base-starter/compare/v22.2.2...v22.3.0) (2026-12-11)

### Highlights for adopters

- **`@lenne.tech/ng-base` 22.3.0 (MINOR): the session cookie is the default, the JWT the API's opt-in** (as nuxt-extensions 4.1.0). The app asks `GET /iam/token` only when `GET /iam/features` reports `jwt: true`, and when the API reports `jwt: false` it deletes a stored `lt-jwt-token` (or `<prefix>-jwt-token`) and keeps the visitor signed in through the httpOnly session cookie. From nest-server 12.16.0 an API on the session cookie reports `jwt: false` by default (`betterAuth.jwt` follows `!cookies`); up to 12.15.x the app still fetches its background JWT, so both can be updated in either order. Apps on the session cookie need only `"@lenne.tech/ng-base": "22.3.0"` and `pnpm install`; an app that needs a JWT makes sure the API reports `jwt: true` (`cookies: false`, or `betterAuth.jwt: true`). ng-base's [migration guide](https://github.com/lenneTech/ng-base/blob/main/migration-guides/22.2.x-to-22.3.0.md) has the details.
- **New `tests/e2e/auth-cookie-default.spec.ts`:** against an API that reports `jwt: false` it checks that the app asks no `/iam/token`, keeps no token cookie, and drops a stale `lt-jwt-token` on the next visit while the visitor stays signed in. Red with ng-base 22.2.2 (the stale cookie stays), green with 22.3.0. CI runs it against nest-server-starter `main` (nest-server 12.16.0, `jwt: false` in cookie mode) and once more against an API with the JWT plugin switched off explicitly, so it never depends on nest-server's default. The full E2E suite passed here against nest-server-starter on 12.15.5 and on 12.16.0, in cookie and in JWT mode.
- **Security:** the image runs on Node 24.24.0 for the December 2026 Node security release (CVE-2026-143941, CVE-2026-143942, CVE-2026-143943, CVE-2026-143948, all high; the SSR server is a TLS client of the API), `engines.node` is `^22.24.0 || ^24.24.0 || >=26.15.0`, and the CI's `setup-node` steps take the newest Node of their line (`check-latest: true`; the runner's cache had served 26.13.1). Guide: [22.3.0-node-december-security-image.md](migration-guides/22.3.0-node-december-security-image.md).
- **Dependencies:** Angular 22.3.3 (CLI, build and ssr 22.3.1), `@types/node` 26.6.12, jsdom 31.1.0 and a refresh within the existing ranges. Held on purpose: better-auth and `@better-auth/passkey` 1.7.29 (in step with nest-server-starter 12.16.0), Playwright 1.65.1 (lt-monorepo's CI image is pinned to it), TypeScript 6.0.3 (Angular 22.3 requires `>=6.0 <6.1`).

### Tests

- **e2e:** the session cookie is the default, a stale token cookie is dropped ([9e4d762](https://github.com/lenneTech/ng-base-starter/commit/9e4d7627bcfac19e2dc73ffabdab8b6ce42b6a17))

### Build System

- Node 24.24.0 for the December 2026 Node security release ([3a19ebf](https://github.com/lenneTech/ng-base-starter/commit/3a19ebfca22b130ca5cbcd1e75b00d60d545376a))
- **deps:** pin @lenne.tech/ng-base 22.3.0 and Angular 22.3.3 ([bd3c02c](https://github.com/lenneTech/ng-base-starter/commit/bd3c02c2ece298bf04a2b7eed1bba85ed931bc8c))

### [22.2.2](https://github.com/lenneTech/ng-base-starter/compare/v22.2.1...v22.2.2) (2026-12-09)

### Highlights for adopters

- **`@lenne.tech/ng-base` 22.2.2:** the hover card no longer flickers when it closes (helm from Spartan CLI 1.11.3), and ng-base's README explains how Better Auth's rate limit treats SSR requests. A project takes it over with `"@lenne.tech/ng-base": "22.2.2"` and `pnpm install`; the peer ranges are unchanged.
- **Keep `NG_PUBLIC_API_PROXY` off on deployed stages.** The `/api` proxy is for classic local mode and does not pass the visitor's IP on, so Better Auth's rate limit would count every visitor as the app server. `docs/1.guide/5.deployment.md` says so now.
- **Dependencies:** Spartan brain 1.11.3, valibot 1.6.0 (as in the Nuxt template; no validator the forms use changed), oxlint 1.97.0, oxfmt 0.82.0, typescript-eslint 8.75.0, lint-staged 17.7.0 and a refresh within the existing ranges. Held on purpose: better-auth and `@better-auth/passkey` 1.7.29 (in step with nest-server-starter 12.15.4), Playwright 1.65.1 (lt-monorepo's CI image is pinned to it), TypeScript 6.0.3 (Angular 22.3 requires `>=6.0 <6.1`).

### Documentation

- **deployment:** NG_PUBLIC_API_PROXY stays off on deployed stages ([988b275](https://github.com/lenneTech/ng-base-starter/commit/988b275aaeb8d5c288be4526f9f23ea7639f7024))

### Build System

- **deps:** pin @lenne.tech/ng-base 22.2.2, Spartan brain 1.11.3 and valibot 1.6.0 ([dd235cf](https://github.com/lenneTech/ng-base-starter/commit/dd235cfcce505ede0a81bd51ae22b7b490870e7f))

### [22.2.1](https://github.com/lenneTech/ng-base-starter/compare/v22.2.0...v22.2.1) (2026-12-05)

### Highlights for adopters

- **The version reads `<Major>.<Minor>.<Build>` with a CI build number** (`@lenne.tech/ng-base` 22.2.1, as in the Nuxt template). The image takes the CI pipeline counter as the runner-stage build arg `APP_VERSION_BUILD`; `GET /api/build-identity` then answers `{ build, commit, version }`, and `/app/admin/system` shows e.g. `22.2.1875` for the app. Major.Minor come from `package.json`, the commit stays the drift detector, and without a build number the `package.json` version is shown as before. The cluster deploy pipeline passes the arg; a docker compose setup needs it among the app service's build args. Guide: [22.2.1-build-number.md](migration-guides/22.2.1-build-number.md).
- **`@lenne.tech/ng-base` 22.2.1** and a lockfile refresh within the existing ranges (babel 8.1.5, jose 6.2.19, tldts 7.6.4 and others). Held on purpose: Playwright 1.65.1 (lt-monorepo's CI image is pinned to it), TypeScript 6.0.3 (Angular 22.3 requires `>=6.0 <6.1`).

### Features

- **system:** the version reads `<Major>.<Minor>.<Build>` with a CI build number, as in the Nuxt template ([020c2cb](https://github.com/lenneTech/ng-base-starter/commit/020c2cbe990d141e98f51c9261cdf43cce9ef68e))

### Documentation

- neutral wording where the header docs and a test named internal projects and hosts ([a8ff660](https://github.com/lenneTech/ng-base-starter/commit/a8ff660adf384529b36885927feaf45a04ffae48))

### Build System

- **deps:** pin @lenne.tech/ng-base 22.2.1 ([ab971d2](https://github.com/lenneTech/ng-base-starter/commit/ab971d2b4a43a0e2d027480d781d389d77986eb6))

## [22.2.0](https://github.com/lenneTech/ng-base-starter/compare/v22.1.5...v22.2.0) (2026-12-05)

### Highlights for adopters

- **`@lenne.tech/ng-base` 22.2.0 (MINOR): raise `@spartan-ng/brain` to 1.11.2.** ng-base regenerated its helm layer from the Spartan 1.11.2 templates, and its peer floor is now `@spartan-ng/brain >=1.11.2`; below that, pnpm's peer check fails. In npm mode a project needs `"@lenne.tech/ng-base": "22.2.0"`, `"@spartan-ng/brain": "1.11.2"` and `pnpm install`. `clsx` and `tailwind-merge` can leave the app's dependencies unless its own code imports them (ng-base now merges classes with `cn`); the starter dropped both. Vendor mode needs lt CLI 1.61.3 and lt-dev 8.42.3 before the core sync; the vendored core then lists its entry points in `src/core/ng-base.exports.json` instead of `ng-package.json` files (CLAUDE.md and AGENTS.md say so now). ng-base's [migration guide](https://github.com/lenneTech/ng-base/blob/main/migration-guides/22.1.x-to-22.2.0.md) has the steps. Measured here: 32 screenshots of 22.1.5 against 22.2.0 (every page, a dialog with a checkbox, a dropdown, a tooltip) are pixel-identical except the auth cards, whose content sits 1 px higher.
- **"Abmelden" stays a sign-out when a session check answers late.** With ng-base up to 22.1.5, a `GET /iam/get-session` answered before the sign-out and delivered after it wrote name and e-mail back into the client-readable auth-state cookie, and the next full load of `/auth/login` went on to `/app`. ng-base 22.2.0 drops such answers. The new `tests/e2e/auth-sign-out-race.spec.ts` forces that order: red with 22.1.5, green with 22.2.0, in cookie and JWT mode.
- **The 2FA setup shows its key as text**, below the QR code, for anyone who cannot scan it, and its forms come back clean after "Abbrechen", as in the Nuxt template. Guide: [22.2.0-two-factor-setup-key.md](migration-guides/22.2.0-two-factor-setup-key.md).
- **A redirect to an unknown page stays a redirect.** A signed-in visitor on `/auth/login?redirect=/app/<unknown>` got the browser's empty error page, because the 404 page set its status on the redirect too. Guide: [22.2.0-not-found-after-redirect.md](migration-guides/22.2.0-not-found-after-redirect.md).
- **The auth cards take their intended width** (416 px on a desktop instead of 224–280 px). Guide: [22.2.0-auth-card-width.md](migration-guides/22.2.0-auth-card-width.md).
- **Security:** the image runs on Node 24.22.3 for the October and November Node security releases, `engines.node` is `^22.23.5 || ^24.22.3 || >=26.13.1` ([22.2.0-node-security-image.md](migration-guides/22.2.0-node-security-image.md)); cross-spawn is overridden for `@hey-api/shared` up to 7.1.1 (GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh, GHSA-w3gc-668g-rf8f; [22.2.0-cross-spawn-override.md](migration-guides/22.2.0-cross-spawn-override.md)); minimatch 11.0.10 for GHSA-3924-r96c-gp9w (low, eslint tooling only).
- **Dependencies:** better-auth and `@better-auth/passkey` 1.7.29 (in step with nest-server-starter), Angular 22.3.2, ng-icons 36.2.0, vitest 5.1.2, eslint 10.16.0, oxlint 1.96.0, oxfmt 0.81.0 (reformats four templates). Held on purpose: Playwright 1.65.1 (lt-monorepo's CI image is pinned to it), TypeScript 6.0.3 (Angular 22.3 requires `>=6.0 <6.1`).
- **E2E:** the ended-session check no longer fails at random ([22.2.0-session-ended-e2e-race.md](migration-guides/22.2.0-session-ended-e2e-race.md)).

### Features

- **settings:** the 2FA setup shows its key as text and its forms come back clean, as in the Nuxt template ([89fa98b](https://github.com/lenneTech/ng-base-starter/commit/89fa98b6400252f7a9de72de53f99f6e24f8a432))

### Bug Fixes

- **layout:** the auth cards take their intended width ([c22456f](https://github.com/lenneTech/ng-base-starter/commit/c22456f247885f913028cb65301eadc502b88d25))
- **error:** a redirect to an unknown page stays a redirect, and the page answers 404 ([85845e3](https://github.com/lenneTech/ng-base-starter/commit/85845e31041625378ad978a1aa31565d3043337e))
- **docker:** run on Node 24.22.3 for the October and November Node security releases ([70b5b69](https://github.com/lenneTech/ng-base-starter/commit/70b5b69d713871ff2ac9d33cac5d4f3cfeb6a829))
- **deps:** override cross-spawn for @hey-api/shared (GHSA-ghv9-86vm-4v8m) ([c817514](https://github.com/lenneTech/ng-base-starter/commit/c8175141653bff6b554e4d38ddbc678d43dabd55))

### Documentation

- **agents:** a vendored core lists its entry points in ng-base.exports.json from ng-base 22.2.0 ([613ea55](https://github.com/lenneTech/ng-base-starter/commit/613ea55d938aed991d3cef078377c3eb1fb7a472))
- **migration-guides:** the November Node release has 17 new CVEs ([2ef162a](https://github.com/lenneTech/ng-base-starter/commit/2ef162a52d37d1d3b07fb142c0b2a234b59e7f45))

### Tests

- **e2e:** "Abmelden" during a late session check does not sign the visitor back in ([19a5559](https://github.com/lenneTech/ng-base-starter/commit/19a5559fdf550169eb82b078ac92f0535ae6d544))
- **e2e:** the ended-session check waits for the page's API requests before the API ends the session ([16d7caf](https://github.com/lenneTech/ng-base-starter/commit/16d7caf260d8661470c26bde1bcb3bd7525d074e))

### Build System

- **deps:** pin @lenne.tech/ng-base 22.2.0 and Spartan brain 1.11.2, Angular 22.3.2 ([8f01aa8](https://github.com/lenneTech/ng-base-starter/commit/8f01aa8621b5f12a930ad43a9dfbf17b15b88312))
- **deps:** better-auth and @better-auth/passkey 1.7.29, in step with nest-server-starter ([758fd40](https://github.com/lenneTech/ng-base-starter/commit/758fd409f16e3bcc8c849511ec44c272927cbc7a))
- **deps:** Spartan brain 1.11.0, vitest 5.1.2, eslint 10.16.0 and tooling ([8a69753](https://github.com/lenneTech/ng-base-starter/commit/8a69753eadea9d39398f1d2807237819127e8909))

### [22.1.5](https://github.com/lenneTech/ng-base-starter/compare/v22.1.4...v22.1.5) (2026-11-26)

### Highlights for adopters

- **`@lenne.tech/ng-base` 22.1.5: a toast raised before the deferred toaster rendered is no longer lost.** The starter loads `<hlm-toaster>` in a `@defer (on idle)` block, and Spartan's toaster clears every toast when it starts. On a direct visit to `/auth/register` or `/auth/forgot-password` against an API without e-mail and password, the toast explaining the redirect was gone in 22.1.4. ng-base now holds such a toast until the toaster has rendered and then shows it once. A project only needs `"@lenne.tech/ng-base": "22.1.5"` and `pnpm install`; the starter's own code is unchanged.
- **`@types/node` 26.6.10**, and a lockfile refresh within the existing ranges (tldts and tldts-core 7.5.6). Held on purpose: better-auth and `@better-auth/passkey` 1.7.19 (in step with nest-server-starter 12.11.3), TypeScript 6.0.3 (Angular 22.3.0 requires `>=6.0 <6.1`).

### Build System

- **deps:** pin @lenne.tech/ng-base 22.1.5 and @types/node 26.6.10 ([89b481f](https://github.com/lenneTech/ng-base-starter/commit/89b481f03f88e9c83eab8f1ea990cf7da13590a0))

### [22.1.4](https://github.com/lenneTech/ng-base-starter/compare/v22.1.3...v22.1.4) (2026-11-26)

### Highlights for adopters

- **`@lenne.tech/ng-base` 22.1.4: an app no longer looks signed in after its session ended on the server.** `validateSession()` signs out a cached user once `GET /iam/get-session` confirms that the API has no session for them (an expired or revoked session), so a reload shows the visitor signed out and the next guarded page asks for a sign-in and leads back. A timeout or network error keeps the user, and so does JWT mode with a stored JWT. A project only needs `"@lenne.tech/ng-base": "22.1.4"` and `pnpm install`. The new `tests/e2e/auth-session-ended.spec.ts` pins it: red with 22.1.3, green with 22.1.4.
- **The pages offer only the sign-in methods `GET /iam/features` reports, as in the Nuxt template (nuxt-base-starter 4.0.6 and 4.0.7).** An API that signs in through social providers alone (`betterAuth.emailAndPassword.enabled: false`, nest-server 12.11.0+) reports `emailAndPassword: false`. The login page then drops the form, "Passwort vergessen?" and "Registrieren"; `/auth/register` and `/auth/forgot-password` send visitors to the login; `/app/settings/security` shows two-factor authentication and passkeys only while the API supports them; `?error=account_not_linked` points at the provider used before; `/auth/setup` says how the first admin signs in. Only an explicit `false` changes a page, so an API before 12.11.0 keeps everything as it was. Never use `trustedProviders` or a `mapProfileToUser` that sets `emailVerified` to link the first admin (nOAuth); see `docs/1.guide/3.configuration.md`. Guides: [22.1.4-sign-in-methods-from-features.md](migration-guides/22.1.4-sign-in-methods-from-features.md), [22.1.4-provider-only-pages.md](migration-guides/22.1.4-provider-only-pages.md).
- **Known in this version, fixed in 22.1.5:** on a direct visit (a bookmark, an old link) the toast that explains the redirect of `/auth/register` and `/auth/forgot-password` is lost, because the deferred toaster clears earlier toasts when it starts. The redirect itself works. Take 22.1.5, which follows with `@lenne.tech/ng-base` 22.1.5.
- **`check` survives a taken port.** `scripts/check-server-start.mjs` starts the built server again on new ports after `EADDRINUSE`, up to three times. Guide: [22.1.4-server-start-retry-and-ended-session-e2e.md](migration-guides/22.1.4-server-start-retry-and-ended-session-e2e.md).
- **Spartan brain 1.10.1 as in ng-base, `@types/node` 26.6.7.** Held on purpose: better-auth and `@better-auth/passkey` 1.7.19 (in step with nest-server-starter 12.11.2), TypeScript 6.0.3 (Angular 22.3.0 requires `>=6.0 <6.1`).

### Features

- **auth:** the pages offer only the sign-in methods /iam/features reports, as in the Nuxt template ([1bce9ed](https://github.com/lenneTech/ng-base-starter/commit/1bce9ed626923d33d84fe3d14e2611ab7f10af65))

### Bug Fixes

- **check:** start the server again after EADDRINUSE ([5cc6d8e](https://github.com/lenneTech/ng-base-starter/commit/5cc6d8e834327f5d13f630a39c142dc73f340f00))
- **ci:** docs rebuild reads the GitLab host from an organization secret ([90ab197](https://github.com/lenneTech/ng-base-starter/commit/90ab197826ff5293d759602d6cc1283fe7b23d78))

### Documentation

- follow the new docs convention (#4) ([d2bedf8](https://github.com/lenneTech/ng-base-starter/commit/d2bedf824e780abcc1d4ed96dd95045ffed0d9b1))

### Tests

- **e2e:** the app stays signed in after switching 2FA on and off ([bada852](https://github.com/lenneTech/ng-base-starter/commit/bada85251748ea071fecca9dafcc57b3d124153a))

### Build System

- **deps:** pin @lenne.tech/ng-base 22.1.4, Spartan brain 1.10.1 and @types/node 26.6.7 ([d134d78](https://github.com/lenneTech/ng-base-starter/commit/d134d78a9354f0e26f455bd12214b0e147fe9f93))

### [22.1.3](https://github.com/lenneTech/ng-base-starter/compare/v22.1.2...v22.1.3) (2026-11-25)

### Highlights for adopters

- **`@lenne.tech/ng-base` 22.1.3: JWT mode survives switching 2FA, and cookie-only APIs get no `/iam/token` requests.** In JWT mode (`cookies: false` in the API) the security page's `setUser({ ...user, twoFactorEnabled })` dropped the app back to the cookie session, so the next request went out without the bearer and failed; it now stays in JWT mode. nest-server 12.11 binds a JWT to its session, and switching 2FA replaces the session: the app takes the new session's JWT from the first `verify-totp` when switching 2FA on (from 12.11.0), and from the `disable` answer when switching it off (from 12.11.1; against 12.11.0, turning 2FA off with `cookies: false` still signs the user out). With `cookies: false` every user signs in once more after the update to 12.11, because a JWT issued before 12.11.0 answers 401. Against an API that reports `jwt: false` in `GET /iam/features` the app no longer asks `/iam/token` for a JWT, which cost a 404 in the console on every sign-in and session check. A project only needs `"@lenne.tech/ng-base": "22.1.3"` and `pnpm install`; the starter's own code is unchanged. E2E in cookie and JWT mode against nest-server-starter 12.11.1: 77 passed each.
- **Spartan brain 1.10.0 and tailwind-merge 3.7.1, as in ng-base.** brain removes no export; `aria-invalid` now follows the error state, which the helm layer already did.
- **Tooling and pnpm 11.29.0, in step with ng-base and nuxt-base-starter 4.0.5.** oxlint 1.95.0, oxfmt 0.80.0 (no file reformatted), oxlint-tsgolint 7.0.2008, typescript-eslint 8.74.0, lint-staged 17.6.2, mongodb 7.9.1, and a lockfile refresh within the existing ranges (tldts and tldts-core 7.5.5 replace tldts 7.4.19 and the deprecated tldts-core 7.4.20). Copy the `packageManager` line into a project's `package.json` to take pnpm 11.29.0. Angular stays on 22.3.0 and `@playwright/test` on 1.65.1 (in step with the `v1.65.1-noble` images of lt-monorepo), both the newest releases. ng-base 22.1.3 is built with Angular 22.2.7 and leaves 22.3 out because of its new library builder; its peer range `^22.2.0` covers 22.3.0, so apps are not affected.
- **Held on purpose:**
  - better-auth and `@better-auth/passkey` 1.7.19, in step with nest-server-starter 12.11.1
  - TypeScript 6.0.3, because Angular 22.3.0 requires `>=6.0 <6.1`

### Build System

- **deps:** pin @lenne.tech/ng-base 22.1.3, Spartan brain 1.10.0, pnpm 11.29.0 and tooling ([4102801](https://github.com/lenneTech/ng-base-starter/commit/4102801d02556f67163a04a3c7e4ca9f0d138d25))

### [22.1.2](https://github.com/lenneTech/ng-base-starter/compare/v22.1.1...v22.1.2) (2026-11-20)

### Highlights for adopters

- **Sign-in through social providers, with an optional silent attempt, as in the Nuxt template (nuxt-base-starter #58).** The login page shows "Mit <Name> anmelden" for every provider `GET /iam/features` lists. `/auth/callback` finishes the sign-in only when the session exists and the auth state is in the `lt-auth-state` cookie, so a browser that refuses the cookie lands on the login page with `error=session_missing` instead of looping. `NG_PUBLIC_AUTH_SILENT_PROVIDER=<id>` (opt-in) takes over an existing provider session once per tab with `prompt=none`; after "Abmelden" no tab signs in silently until the next completed sign-in. Provider error codes become fixed German texts, and `error_description` never reaches the page. Provider options such as Microsoft's `tenantId` need nest-server 12.10.0 or later; take 12.10.1, the security release on top. Guide: [22.1.2-social-sign-in.md](migration-guides/22.1.2-social-sign-in.md).
- **`@lenne.tech/ng-base` 22.1.2**, the first release with `signIn.social`. Angular, CLI, build and ssr 22.3.0 (no code migration), jsdom 31.0.1, vitest 5.1.1, `@playwright/test` 1.65.1 (in step with the `v1.65.1-noble` images of lt-monorepo 3.18.8), pnpm 11.28.12. better-auth and `@better-auth/passkey` stay on 1.7.19. The three minimatch overrides are gone, because every consumer requests a fixed minimatch itself. CLAUDE.md and AGENTS.md carry the AI rules file of CLI 22.3.0.
- **Docs:** the README says what `lt frontend angular` removes and rewrites (lt CLI 1.58.6), and the 22.1.1 orphan guide names the changed `no-shutdown.mjs` fixture.

### Features

- **auth:** sign in through social providers, optionally silent, as in the Nuxt template ([c236929](https://github.com/lenneTech/ng-base-starter/commit/c2369290e4f62ace91f8086ffc13748f602e5d83))

### Documentation

- lt frontend angular removes the repo files and the starter's identity too (lt CLI 1.58.6) ([56efc56](https://github.com/lenneTech/ng-base-starter/commit/56efc567c1f16602c2122e32ab490d1c90b16d11))
- **migration:** the 22.1.1 orphan guide names the changed no-shutdown.mjs fixture ([66056e6](https://github.com/lenneTech/ng-base-starter/commit/66056e6680a66075ead6c76db6ff24b65bed7fad))

### Build System

- **deps:** pin @lenne.tech/ng-base 22.1.2, Angular 22.3.0, jsdom 31.0.1 ([b64f6f4](https://github.com/lenneTech/ng-base-starter/commit/b64f6f42df43647a2ee8729349aca67aad688d66))

### [22.1.1](https://github.com/lenneTech/ng-base-starter/compare/v22.1.0...v22.1.1) (2026-11-11)

### Highlights for adopters

- **Keyboard users reach "Passwort vergessen?" again, and the header speaks German.** The login page's reset link carried `tabindex="-1"`, so the password reset was out of reach without a mouse (WCAG 2.1.1). The header's sign-out button was named "Logout" and its sign-in link "Login"; they are now "Abmelden" and "Anmelden". E2E specs that looked for "Logout" use `getByLabel('Abmelden', { exact: true })`. Guide: [22.1.1-sign-in-labels-and-forgot-password-link.md](migration-guides/22.1.1-sign-in-labels-and-forgot-password-link.md).
- **An interrupted `check` no longer leaves the built server running.** `check:server-start` makes the server ignore SIGTERM, as PID 1 in a container does. Ctrl-C or a watchdog that ended the check left it running without a parent, for hours. It now ends itself once the check is gone. The guide also shows how to find leftovers from earlier runs: [22.1.1-check-server-start-orphan.md](migration-guides/22.1.1-check-server-start-orphan.md).
- **E2E proof that the server-rendered HTML never contains the internal `NG_API_URL`.** The new spec starts the built server against an unreachable internal host and against the API under its second spelling, and checks every server-rendered page signed out, signed in and as admin. A project found the leak through image URLs built with `buildUrl()`; links that end up in the HTML take `buildBrowserUrl()` or `LtFileService.getFileUrl()`.
- **`@lenne.tech/ng-base` 22.1.1.** SSR regression tests and clearer JSDoc on `buildUrl()` (requests) versus `buildBrowserUrl()` (every URL that ends up in the HTML); the shipped code is unchanged. better-auth and `@better-auth/passkey` stay on 1.7.19, in step with nest-server-starter 12.8.9; overrides minimatch 11.0.5 and postcss-selector-parser 6.1.6.
- **In step with the Nuxt template.** The admin specs leave the app before they drop the session, the lifecycle spec generates new backup codes, and `check` fails when `version` and the ng-base pin differ.

### Bug Fixes

- **a11y:** reach "Passwort vergessen?" by keyboard, German sign-in and sign-out labels, as in the Nuxt template ([6e81cf6](https://github.com/lenneTech/ng-base-starter/commit/6e81cf634100583aac97bda468028adcd16fe226))
- **check:** end the server when check-server-start is interrupted ([543ce41](https://github.com/lenneTech/ng-base-starter/commit/543ce41a86ad4a740823a53aad5855d3bac26f68))

### Tests

- **e2e:** the server-rendered HTML never contains the internal API URL ([9ee3f8d](https://github.com/lenneTech/ng-base-starter/commit/9ee3f8d461398748e223f3c0a78aeff371bb86ca))
- **e2e:** leave the app before dropping the session, generate new backup codes, as in the Nuxt template ([53ca9ab](https://github.com/lenneTech/ng-base-starter/commit/53ca9ab6d44829503cd313a97a8e82d330e41c12))
- fail check when the version and the ng-base pin differ, as in the Nuxt template ([356e338](https://github.com/lenneTech/ng-base-starter/commit/356e338e7e11864279ce48aefd795d89ee7f8ebd))

### Build System

- **deps:** pin @lenne.tech/ng-base 22.1.1, minimatch 11.0.5, postcss-selector-parser 6.1.6 ([5f15432](https://github.com/lenneTech/ng-base-starter/commit/5f154328b8dd16f90ba3fdd60f49834506783df9))

## [22.1.0](https://github.com/lenneTech/ng-base-starter/compare/v22.0.5...v22.1.0) (2026-11-11)

### Highlights for adopters

- **`@lenne.tech/ng-base` 22.1.0 (MINOR).** `authenticateWithPasskey()` no longer returns `session`, `twoFactor.verifyTotp()` / `verifyBackupCode()` no longer return Better Auth's opaque session token, and eight unused text keys are gone. The starter's own pages read none of them; a project that does follows ng-base's [migration guide](https://github.com/lenneTech/ng-base/blob/main/migration-guides/22.0.x-to-22.1.0.md).
- **better-auth and `@better-auth/passkey` 1.7.19**, in step with nest-server-starter 12.8.8, so a generated workspace keeps one better-auth version (`check:workspace`); typescript-eslint 8.72.2, oxlint 1.93.0, oxfmt 0.78.0.
- **`pnpm run generate-types` works again, and its output is no longer linted.** `.oxfmtrc.jsonc` ignored `src/api-client`, so the generator's oxfmt step exited 2 and every run ended with exit code 1. oxfmt now formats the client, and oxlint ignores it: measured against nest-server-starter 12.8.4, `lint` reported 36 findings in generated files, a `no-floating-promises` error among them, and now none. Guide: [22.1.0-oxlint-ignores-generated-client.md](migration-guides/22.1.0-oxlint-ignores-generated-client.md).
- **The System page shows when the API does not report its build.** A failed `GET /meta` used to read as an unknown commit, indistinguishable from a local build. It is now the alert "API-Build nicht abrufbar" with "Erneut versuchen": busy without losing the focus, a failed retry reported with its time, a successful one moving the focus to the API figures. Guide: [22.1.0-system-page-api-error.md](migration-guides/22.1.0-system-page-api-error.md).
- **The 2FA page says why a code was refused.** An expired challenge or too many attempts sends the user back to the sign-in (the deep link kept), a temporarily locked account asks them to wait; before, all three read "Code ungültig". Error toasts translate a project's own `#PROJ_0001:` codes too. Guide: [22.1.0-two-factor-refusals.md](migration-guides/22.1.0-two-factor-refusals.md).
- **`check` proves the built server shuts down on SIGTERM** within Docker's 10 s grace period, with PID 1 semantics. Guide: [22.1.0-check-graceful-shutdown.md](migration-guides/22.1.0-check-graceful-shutdown.md).
- **In step with the Nuxt template** (nuxt-base-starter since 2.38.0): new E2E specs for the admin role (`grantAdminRole`), the System page's error state, the AI prompts' `includeDisabled`, the site name and repository link, the JS-readable token cookie after 2FA (a JWT or nothing), and a rate-limited resend; a guard that a release renames its `next-` migration guides.

### Features

- **check:** prove the built server shuts down on SIGTERM ([9c979bc](https://github.com/lenneTech/ng-base-starter/commit/9c979bc9dc0baf2c760b94460e439234ef737491))

### Bug Fixes

- **lint:** leave the generated API client to its generator, and let oxfmt format it ([a933835](https://github.com/lenneTech/ng-base-starter/commit/a9338355a5c8525d1dd752b234302dede47bbca9))
- **admin:** show a failed build query on the System page, with a retry ([dda146e](https://github.com/lenneTech/ng-base-starter/commit/dda146e2528287350a3a151380fb79a3d4df7a96))
- **auth:** say why a second factor was refused ([ad10764](https://github.com/lenneTech/ng-base-starter/commit/ad107645827244a4197ed4cb00b0513da4ddf44e))

### Documentation

- the version moves with the ng-base pin, and `next-` guides get its number ([8f9555c](https://github.com/lenneTech/ng-base-starter/commit/8f9555c8c683a7c374d325da718710037db3e04d))

### Tests

- **e2e:** admin role, System page, AI prompts, site identity, token cookie and rate limit, as in the Nuxt template ([31b0886](https://github.com/lenneTech/ng-base-starter/commit/31b0886dd8199df69a763c3f5a3fe23b4bcecd12))

### Build System

- **deps:** pin @lenne.tech/ng-base 22.1.0, better-auth 1.7.19 ([8f1c649](https://github.com/lenneTech/ng-base-starter/commit/8f1c649de91795fd2125c31342df3338be1b7968))

### [22.0.5](https://github.com/lenneTech/ng-base-starter/compare/v22.0.4...v22.0.5) (2026-11-09)

### Highlights for adopters

- **No self sign-up? Close it in the API, not only in the app.** Deleting the registration page or its link removes the form, not the endpoint: `POST /iam/sign-up/email` stays open to anybody with a plain request. An invitation-only project sets `betterAuth.emailAndPassword.disableSignUp: true` in the API (from nest-server 12.3.0 it closes social sign-up too); `GET /iam/features` then reports `signUpEnabled: false`, the login page hides its "Registrieren" link and `/auth/register` sends visitors to the login, so the page can stay (README, auth rule 12 in `CLAUDE.md`).
- **Latest dependencies, in step with nest-server-starter 12.8.4 and later.** Angular 22.2.5, better-auth and `@better-auth/passkey` 1.7.18 (the version nest-server-starter pins from 12.8.4 on; lt-monorepo's `check:workspace` allows one better-auth version per workspace), Tailwind CSS 4.3.5, `@playwright/test` 1.65.0 (lt-monorepo 3.18.5 runs the matching CI image `v1.65.0-noble`), oxlint 1.92.0, oxfmt 0.77.0. The initial bundle stays at 498.92 kB.
- **`@lenne.tech/ng-base` 22.0.5.** Built and tested with Angular 22.2.5; nothing changes for apps.

### Documentation

- close self sign-up in the API, not only by removing the page ([7def9b1](https://github.com/lenneTech/ng-base-starter/commit/7def9b1e511ed67005e9d1f3f45fd79dab79e0d0))

### Build System

- **deps:** update @playwright/test to 1.65.0 ([57f0c21](https://github.com/lenneTech/ng-base-starter/commit/57f0c219d44918ae376f3909c3e91dc2ba72b19f))
- **deps:** update Angular 22.2.5, better-auth 1.7.18, Tailwind 4.3.5 and the dev tooling ([6be21b1](https://github.com/lenneTech/ng-base-starter/commit/6be21b11e65a469e7261b55aca46c99fb6d7f9fd))
- **deps:** pin @lenne.tech/ng-base 22.0.5 ([d2cc867](https://github.com/lenneTech/ng-base-starter/commit/d2cc86774ea0e54590f07e90b1d5839b90ffaedb))
- **deps:** keep jsdom on 30.1.3, the Angular CLI 22.2.6 baseline ([ea09f24](https://github.com/lenneTech/ng-base-starter/commit/ea09f241caa39f1f7dbfc450f9c857fadc2ebe21))

### [22.0.4](https://github.com/lenneTech/ng-base-starter/compare/v22.0.3...v22.0.4) (2026-11-07)

### Highlights for adopters

- **The starter carries the version of the ng-base it pins.** From this release on, `version` equals the exactly pinned `@lenne.tech/ng-base` version, every ng-base release gets a starter release with the same number, and changes to the starter alone ship with the next one (README, `CLAUDE.md`). v22.0.3 (with ng-base 22.0.2) is the one exception; ng-base skipped 22.0.3 for it. A project generated from the starter keeps a version of its own.
- **`@lenne.tech/ng-base` 22.0.4.** No change for apps: ng-base is now published through npm Trusted Publishing, still with provenance.

### Documentation

- the starter carries the version of the ng-base it pins ([0d298aa](https://github.com/lenneTech/ng-base-starter/commit/0d298aa29ff278cbbfb307c21fbe1c8ca1837be4))

### Build System

- **deps:** pin @lenne.tech/ng-base 22.0.4 ([16c94c3](https://github.com/lenneTech/ng-base-starter/commit/16c94c3071938206d6554f2396fa1758e3aeab4f))

### [22.0.3](https://github.com/lenneTech/ng-base-starter/compare/v22.0.2...v22.0.3) (2026-11-07)

### Highlights for adopters

- **A quiet app log behind the reverse proxy.** Behind Traefik (TurboOps) and Caddy (`lt dev`) every request carries `X-Forwarded-*` headers, which SSR used to drop with a two-line warning each: ten lines per request in the app log and in the `lt dev` terminal. SSR now trusts `X-Forwarded-Host` and `X-Forwarded-Proto`, so it sees the public `https://` URL, and the other forwarded headers are removed before rendering. `NG_TRUST_PROXY_HEADERS` (comma separated, Angular's own variable) replaces the trusted list.
- **A forwarded host must be an allowed host.** Angular checks `X-Forwarded-Host` against the same allowed hosts as `Host` (the host of `NG_PUBLIC_SITE_URL`, `NG_ALLOWED_HOSTS`, the local names in `angular.json`) and answers 400 to any other. TurboOps and `lt dev` set it to the public host and need nothing. A proxy that rewrites `Host` to an internal name sets `NG_TRUST_PROXY_HEADERS=x-forwarded-proto`, so `Host` stays the only host SSR sees.
- **No late analytics start after the app is gone.** The lazily loaded Plausible tracker no longer starts once the app was destroyed while it loaded, which ended in an `ObjectUnsubscribedError`; its spec no longer fails under the load of `pnpm run check`.

### Bug Fixes

- **server:** trust the proxy's forwarded host and scheme during SSR ([b3573fe](https://github.com/lenneTech/ng-base-starter/commit/b3573fec3a36298be7daabe3c650240517aef6ef))
- **analytics:** start no tracker once the app is gone ([a7ee2f4](https://github.com/lenneTech/ng-base-starter/commit/a7ee2f4138dbb57570c514535cc63365af0b2f95))

### [22.0.2](https://github.com/lenneTech/ng-base-starter/compare/v22.0.1...v22.0.2) (2026-11-07)

### Highlights for adopters

- **Local sign-up without SMTP finds its link.** With `NG_PUBLIC_APP_ENV=local` (what `.env.example` sets, so every project generated by `lt fullstack init`) the "E-Mail bestätigen" page shows a notice "Lokal ohne SMTP": the verification link stands in the API terminal, in the log line `[EMAIL VERIFICATION]`. Any other value, or none, leaves the page as it was (DEV-4131).
- **The verify-email page fits a 320 px screen.** The resend button wraps its label, countdown included, and long addresses break instead of widening the card.
- **`@lenne.tech/ng-base` 22.0.2.** No API change; a vendored `src/core/` no longer shows the two eqeqeq lint warnings of the helm date pickers.

### Bug Fixes

- **auth:** say where the verification link is on a local stage ([b119871](https://github.com/lenneTech/ng-base-starter/commit/b11987139dc27d01bc63e9c942c57b65981a502b))
- **auth:** let the verify-email page fit a 320 px screen ([a2299d9](https://github.com/lenneTech/ng-base-starter/commit/a2299d97fd97267d4d712f70b1d7b75f8e698e5d))

### Build System

- **deps:** pin @lenne.tech/ng-base 22.0.2 ([25f29fd](https://github.com/lenneTech/ng-base-starter/commit/25f29fd21769e334b8b6d770b337e0c6a965b34d))

### [22.0.1](https://github.com/lenneTech/ng-base-starter/compare/v22.0.0...v22.0.1) (2026-11-06)

### Highlights for adopters

- **`@lenne.tech/ng-base` 22.0.1.** JWT mode keeps `authMode` after sign-in, dialogs scroll again (their styles were dropped by a broken Tailwind source list), and the passkey and 2FA texts are fixed.
- **Disabled AI prompts stay manageable.** The prompt management page lists disabled prompts with their "inaktiv" badge (nest-server 12.7.0 `GET /ai/prompts?includeDisabled=true`; 12.6.x ignores the option), the chat's prompt picker offers enabled prompts only.
- **The built server listens on 3001 by default**, the app port of the backend contract, so `node .output/server/index.mjs` no longer collides with the API on 3000. The Docker image keeps setting `PORT=3000`.
- **Projects generated by `lt fullstack init` pass `check` out of the box**, in npm and vendor mode: unit tests on jsdom as in a fresh lockfile, vendored `src/core/` kept out of the Tailwind scan (the stylesheet had doubled), and contract tests that tolerate what the CLI writes (no `.github/`, the URL block of `lt dev`, the vendor notice, the rewritten `site.ts`).
- **`SITE_REPO_URL` in `src/app/shared/site.ts`** is the only place that names the repository; `null` hides every GitHub link.

### Features

- **site:** keep the project name and repository link in site.ts only ([4707059](https://github.com/lenneTech/ng-base-starter/commit/47070598bc1b2687407287ae39e8063f60b44fbc))

### Bug Fixes

- **ai:** list disabled prompts on the management page, never in the chat ([70afb3e](https://github.com/lenneTech/ng-base-starter/commit/70afb3e230a24484ddb5b8cd9314b6d628621a04))
- **server:** let the built server listen on 3001 by default ([42d4b45](https://github.com/lenneTech/ng-base-starter/commit/42d4b454cb63c7abb52f286cd3bd0792097f73f4))
- **styles:** keep the vendored ng-base core out of the Tailwind scan ([3044c5f](https://github.com/lenneTech/ng-base-starter/commit/3044c5fe86e95642942428403211aeffb0e9326b))
- **settings:** spell "Passwortlose Anmeldung" on the security page ([f2ef9ce](https://github.com/lenneTech/ng-base-starter/commit/f2ef9ce498b651f540ab1f7e8577fea728b790a5))
- **test:** run the unit tests on jsdom, as a generated project does ([5d510ce](https://github.com/lenneTech/ng-base-starter/commit/5d510ceacc663d91c6910320b7bf4363e44b6060))
- **test:** tolerate a template without its own CI workflows ([4236b0c](https://github.com/lenneTech/ng-base-starter/commit/4236b0ce46b84dc20b7b087bb1d98b8114e8d039))
- **test:** compare CLAUDE.md and AGENTS.md without the URL block of lt dev ([1642f6b](https://github.com/lenneTech/ng-base-starter/commit/1642f6bea045997b3ded82da48466a7c2c2332ca))
- **test:** let the site contract pass once the CLI rewrote site.ts ([691993b](https://github.com/lenneTech/ng-base-starter/commit/691993b881331744a392ec37a089984cf92af8fe))
- **test:** pass check in projects generated by lt CLI 1.57.0, npm and vendor mode ([23f0bae](https://github.com/lenneTech/ng-base-starter/commit/23f0baeabb77769b26b54a4fca452c1144f824dd))
- **test:** ignore the CLI's vendor notice when checking the agent docs ([d56cf96](https://github.com/lenneTech/ng-base-starter/commit/d56cf965948014c6e93b8238f5adf43046280dfb))
- **test:** accept a project name with a quote in the site contract ([b54e13c](https://github.com/lenneTech/ng-base-starter/commit/b54e13c8ebbc76203f74ea0b92e74ad8271d4c02))

### Build System

- **deps:** pin @lenne.tech/ng-base 22.0.1 ([ad12c6a](https://github.com/lenneTech/ng-base-starter/commit/ad12c6ac4d5246a03920955aa3b36d0b3eb6e3e3))
- raise the initial bundle warning to 650 kB ([b1ecb82](https://github.com/lenneTech/ng-base-starter/commit/b1ecb82e99f00425a0178cee5c5380777856a297))

### CI/CD

- move the workflows to the current actions ([f275d25](https://github.com/lenneTech/ng-base-starter/commit/f275d25cbe0fddc97e0a360afca1009b22b43ab1))
- run on ubuntu-26.04, the current LTS ([ea15352](https://github.com/lenneTech/ng-base-starter/commit/ea1535210564a570a7d70c9db58142d78c8e7a09))

## [22.0.0](https://github.com/lenneTech/ng-base-starter/compare/v14.0.1...v22.0.0) (2026-11-06)

### Highlights for adopters

- **Rebuilt from scratch on Angular 22.** The 14.x starter (Angular 14, `@nguniversal`, Bootstrap) is replaced by a fresh `ng new` 22.2.6 app on the lenne.Tech stack: standalone and zoneless with signals, SSR with `@angular/ssr`, Tailwind 4, `@lenne.tech/ng-base` 22.0.0, Signal Forms with Valibot and a generated hey-api client. Routes, pages and UX follow nuxt-base-starter 2.38: sign-in with 2FA and passkeys in cookie and JWT mode, security settings, AI chat and AI administration, a system page, and the bug.lt reporter outside production. Every runtime value comes from `NG_*` environment variables the SSR server reads per request, so one image runs on every stage. It is the frontend `lt fullstack init --frontend angular` puts into `projects/app`. Nothing of 14.x carries over: follow the [14.x to 22.0.0 migration guide](https://github.com/lenneTech/ng-base-starter/blob/v22.0.0/migration-guides/14.x-to-22.0.0.md).

### Features

- rebuild ng-base-starter on Angular 22 ([acc2db0](https://github.com/lenneTech/ng-base-starter/commit/acc2db07260b86c73eb802968d662d25f4b6e625))

### Build System

- **deps:** pin @lenne.tech/ng-base 22.0.0 from the registry ([75b3939](https://github.com/lenneTech/ng-base-starter/commit/75b3939d13037764742105f9744b4990d7d858c7))

### CI/CD

- **release:** ignore a missing final newline when cutting the release notes ([f9f3dde](https://github.com/lenneTech/ng-base-starter/commit/f9f3dde5b78b741adf56afeba45b447e669bdf66))