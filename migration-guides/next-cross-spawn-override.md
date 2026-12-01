# Migration Guide: next — `pnpm audit` is red on cross-spawn (GHSA-ghv9-86vm-4v8m)

One override. The app does not change.

**Since 2026-12-01, `pnpm audit` reports a critical advisory, and `check` fails on it.** GHSA-ghv9-86vm-4v8m
(cross-spawn: command injection on Windows when spawning batch files) covers cross-spawn `>=7.0.0 <7.1.0`. It reaches
the project through `@hey-api/openapi-ts` 0.99.0 > `@hey-api/shared` 0.5.0, the newest releases of both, and
`@hey-api/shared` pins cross-spawn exactly at 7.0.6. No update fixes it. Every other consumer in the tree (cross-env,
eslint) already resolves 7.1.2.

**The starter overrides cross-spawn for that one consumer.** `@hey-api/shared` imports only `sync` from it, to run the
formatter after `pnpm run generate-types`, and 7.1.2 exports it unchanged. Measured: `generate-types` against
nest-server-starter 12.12.0 wrote a byte-identical `src/api-client` under 7.0.6 and 7.1.2. Same entry as the Nuxt
template.

| Project                                  | What to do |
| ---------------------------------------- | ---------- |
| `pnpm audit` names GHSA-ghv9-86vm-4v8m   | Step 1     |
| `pnpm why cross-spawn` shows only 7.1.0+ | Nothing    |

## Upgrade steps (existing project)

### 1. The override

Check the path first; yours may differ:

```bash
pnpm why cross-spawn
```

When `@hey-api/shared` is the only consumer below 7.1.0, add to `overrides` in `pnpm-workspace.yaml` (in an
`lt fullstack` monorepo the root `pnpm-workspace.yaml`, where the lt CLI hoists the app's overrides):

```yaml
overrides:
  # cross-spawn, command injection on Windows when spawning batch files (GHSA-ghv9-86vm-4v8m, critical,
  # patched 7.1.0). @hey-api/shared 0.5.0 pins 7.0.6 exactly. Drop once it requests >=7.1.0 itself.
  '@hey-api/shared>cross-spawn@<7.1.0': 7.1.2
```

Another consumer below 7.1.0 gets its own scoped key, or widen the key to `'cross-spawn@>=7.0.0 <7.1.0': 7.1.2`. Then:

```bash
pnpm install
```

## Check it

```bash
pnpm why cross-spawn   # only 7.1.0 or newer
pnpm audit             # no GHSA-ghv9-86vm-4v8m
pnpm run check
```