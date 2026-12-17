# Migration Guide: a semver override for `generate-types`, pnpm 11.29.1, oxlint 1.98 and oxfmt 0.83

A dependency change. The app's code does not change. Same change as nuxt-base-starter 4.1.1.

**`pnpm audit` is red in every project generated from the starter since 2026-12-16.** The advisory
[GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) (moderate, a ReDoS in semver's range
parsing, `>=7.0.0 <7.8.6`) hits the semver 7.8.4 that `@hey-api/openapi-ts` brings through `@hey-api/shared`.
`@hey-api/shared` 0.5.0, its newest release, pins semver at exactly 7.8.4, so no package update fixes it; an
override does. The code runs only in `pnpm run generate-types`, never in the app or the SSR server, but
`pnpm audit` is part of `check` and of the CI, so both stay red until the override is in.

| Project                                  | What to do |
| ---------------------------------------- | ---------- |
| Every project generated from the starter | Steps 1–3  |

## Upgrade steps (existing project)

In an `lt fullstack` monorepo the overrides live in the root `pnpm-workspace.yaml` (the CLI hoists them there),
the package versions in `projects/app/package.json` and the `packageManager` line in every `package.json`.

### 1. The semver override

In the `overrides` of `pnpm-workspace.yaml`, next to the `cross-spawn` entry that is scoped the same way:

```yaml
'@hey-api/shared>semver@<7.8.6': 7.8.6
```

Scoped to `@hey-api/shared`: every other semver 7 consumer already resolves 7.8.6. 7.8.6 is the same major;
`@hey-api/shared` uses only `coerce`, `parse`, `satisfies` and `minVersion` from it. Measured 2026-12-16:
`generate-types` against nest-server-starter 12.16.1 wrote a byte-identical `src/api-client` (17 files) under
7.8.4 and 7.8.6.

### 2. Tools

```json
"oxfmt": "0.83.0",
"oxlint": "1.98.0"
```

Measured 2026-12-16: oxlint 1.98.0 reports nothing new in the template (`--type-aware`, also with
`--deny-warnings`), and oxfmt 0.83.0 reformats nothing. Your own code may differ: run step 3.

And pnpm 11.29.1, a security release of pnpm itself (it patches cross-spawn, tar, glob and minimatch inside
pnpm). Take the `packageManager` line from the starter's `package.json`; the Dockerfile and the CI derive pnpm
from it:

```json
"packageManager": "pnpm@11.29.1+sha512.c13adfdbf6ba9addb9714ca4dc9538819d49c16ed3f142ff1d509c259df825378f6884aa6c673b0c67ded5d08e7ca5e052393a4d638f72ef3981472989836c73"
```

### 3. Install and check

```bash
pnpm install
pnpm audit         # no known vulnerabilities
pnpm run check
```

After step 1 and `pnpm install` the lockfile resolves semver 7.8.6 only, and `pnpm audit` reports nothing.