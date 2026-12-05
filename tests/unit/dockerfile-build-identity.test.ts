// @vitest-environment node
/**
 * The image carries its build identity into the running server: the commit (drift detector against the API's
 * `GET /meta`) and, from ng-base 22.2.1, the build number (the CI pipeline counter, for people). `ltBuildIdentity()`
 * in `src/server.ts` answers `GET /api/build-identity` with both, and with a build number the version reads
 * `<Major>.<Minor>.<Build>` on `/app/admin/system` (as in the Nuxt template, nuxt-base-starter e6f41ab).
 *
 * Both values are build args of the RUNNER stage, so a new commit or pipeline number never invalidates the cached
 * build layer, and both are exported twice: as the public `NG_PUBLIC_APP_*` value and as the prefix-free
 * `APP_VERSION_*` the server falls back to when a platform blanks the public one. The build number defaults to empty:
 * a local build has none and keeps the `package.json` version.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dockerfile = readFileSync(join(import.meta.dirname, '..', '..', 'Dockerfile'), 'utf8');

/** The instructions of the last stage (`FROM … AS runner`), continuation lines joined, comments dropped. */
function runnerStage(): string[] {
  const lines = dockerfile
    .replace(/\\\r?\n\s*/g, ' ')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
  const lastFrom = lines.findLastIndex((line) => /^FROM\s/i.test(line));
  return lines.slice(lastFrom);
}

/** `ENV` assignments of a stage as name → value (both `ENV a=b c=d` and `ENV a b`). */
function envOf(stage: string[]): Map<string, string> {
  const env = new Map<string, string>();
  for (const line of stage.filter((entry) => /^ENV\s/i.test(entry))) {
    const rest = line.replace(/^ENV\s+/i, '');
    if (rest.includes('=')) {
      for (const [, name, value] of rest.matchAll(/([A-Za-z_][A-Za-z0-9_]*)=(\S*)/g)) {
        env.set(name, value);
      }
    } else {
      const [name, ...value] = rest.split(/\s+/);
      env.set(name, value.join(' '));
    }
  }
  return env;
}

describe('Dockerfile: build identity in the runner stage', () => {
  const stage = runnerStage();
  const env = envOf(stage);

  it('is the runner stage', () => {
    expect(stage[0]).toMatch(/\sAS\s+runner$/i);
  });

  it('takes the commit as a runner build arg and exports it public and prefix-free', () => {
    expect(stage).toContain('ARG APP_VERSION_COMMIT=unknown');
    expect(env.get('NG_PUBLIC_APP_COMMIT')).toBe('$APP_VERSION_COMMIT');
    expect(env.get('APP_VERSION_COMMIT')).toBe('$APP_VERSION_COMMIT');
  });

  it('takes the build number as a runner build arg, empty by default, and exports it public and prefix-free', () => {
    expect(stage).toContain('ARG APP_VERSION_BUILD=');
    expect(env.get('NG_PUBLIC_APP_BUILD')).toBe('$APP_VERSION_BUILD');
    expect(env.get('APP_VERSION_BUILD')).toBe('$APP_VERSION_BUILD');
  });

  it('declares neither value in an earlier stage, so the build layer stays cacheable', () => {
    const earlier = dockerfile.slice(0, dockerfile.search(/^FROM\s.*\sAS\s+runner\s*$/im));
    expect(earlier).not.toMatch(/^\s*ARG\s+APP_VERSION_(COMMIT|BUILD)\b/m);
  });
});
