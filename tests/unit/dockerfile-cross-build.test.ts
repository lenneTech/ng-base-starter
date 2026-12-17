// @vitest-environment node
/**
 * The Dockerfile builds across platforms: `deps` and `builder` run on the platform of the machine that builds
 * (`FROM --platform=$BUILDPLATFORM`), only the runner on the platform the image is for. A multi-platform build then
 * runs `pnpm install` and `ng build` once and natively, instead of once per platform under emulation (as in the Nuxt
 * template, nuxt-base-starter `scripts/dockerfile-cross-build.test.mjs`).
 *
 * Two things keep that safe, and this file pins both:
 * - every stage that installs or builds carries the flag, and the runner does not (a runner on the build platform
 *   would ship an image of the wrong architecture);
 * - the runner's guard fails the build when a native binary for another architecture reaches `.output`. It is run
 *   here against synthetic ELF headers, with `uname` stubbed.
 *
 * The checks name no stage list, so a project may add a stage of its own (one that installs a native addon for
 * `$TARGETARCH`, say) without this file in the way.
 */
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const dockerfile = readFileSync(join(import.meta.dirname, '..', '..', 'Dockerfile'), 'utf8');

interface Stage {
  body: string;
  from: string;
  name: string;
}

/** The stages in order: the `FROM` line and the lines up to the next `FROM`. */
function dockerStages(text: string): Stage[] {
  return text
    .split(/^(?=FROM )/m)
    .filter((part) => part.startsWith('FROM '))
    .map((part) => {
      const from = part.slice(0, part.indexOf('\n'));
      return { body: part, from, name: /\sAS\s+(\S+)/i.exec(from)?.[1] ?? '' };
    });
}

/** The command of the RUN instruction that contains `marker`, continuation lines included. */
function runCommand(stageBody: string, marker: string): string {
  const lines = stageBody.split('\n');
  for (let start = 0; start < lines.length; start++) {
    if (!lines[start]?.startsWith('RUN ')) continue;
    let end = start;
    while (end < lines.length - 1 && lines[end]?.endsWith('\\')) end++;
    const command = lines.slice(start, end + 1).join('\n');
    if (command.includes(marker)) return command.replace(/^RUN /, '');
  }
  return '';
}

const stages = dockerStages(dockerfile);
const runner = stages.at(-1);

describe('Dockerfile stages', () => {
  it('ends with the runner stage', () => {
    expect(runner?.name).toBe('runner');
  });

  it('runs every stage that installs or builds on the build platform', () => {
    const working = stages.filter((stage) => /pnpm install|pnpm run build/.test(stage.body));
    expect(working.map((stage) => stage.name)).toEqual(['deps', 'builder']);
    for (const stage of working) {
      expect(stage.from, stage.name).toMatch(/^FROM --platform=\$BUILDPLATFORM node:/);
    }
  });

  it('runs the runner on the target platform: no --platform in its FROM', () => {
    expect(runner?.from).not.toMatch(/--platform/);
  });

  it('uses the same image in every stage', () => {
    const images = new Set(stages.map((stage) => stage.from.replace(/^FROM (?:--\S+ )*/, '').split(/\s/)[0]));
    expect([...images]).toHaveLength(1);
  });
});

// The guard is POSIX shell, run by the image's busybox; macOS and Linux run it the same way.
describe.skipIf(process.platform === 'win32')('runner guard against native binaries of another architecture', () => {
  const guard = runCommand(runner?.body ?? '', '7f454c46');
  const root = mkdtempSync(join(tmpdir(), 'ngbs-cross-build-'));
  afterAll(() => rmSync(root, { force: true, recursive: true }));

  const X86_64 = 62;
  const AARCH64 = 183;
  let caseNo = 0;

  /** An ELF header with the given e_machine, enough for the guard's two reads. */
  function elf(machine: number): Uint8Array {
    const header = new Uint8Array(64);
    header.set([0x7f, 0x45, 0x4c, 0x46, 2, 1, 1], 0);
    new DataView(header.buffer).setUint16(18, machine, true);
    return header;
  }

  /** Runs the guard in a fresh directory holding `files` under `.output`, with `uname -m` answering `arch`. */
  function runGuard(arch: string, files: Record<string, string | Uint8Array>): { code: number; stderr: string } {
    const dir = join(root, String(++caseNo));
    for (const [path, content] of Object.entries(files)) {
      const file = join(dir, '.output', path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, content);
    }
    const bin = join(dir, 'bin');
    mkdirSync(bin);
    writeFileSync(join(bin, 'uname'), `#!/bin/sh\necho ${arch}\n`);
    chmodSync(join(bin, 'uname'), 0o755);
    try {
      execFileSync('sh', ['-c', guard], { cwd: dir, env: { ...process.env, PATH: `${bin}:${process.env['PATH']}` }, stdio: 'pipe' });
      return { code: 0, stderr: '' };
    } catch (error) {
      const failure = error as { status: number; stderr: unknown };
      return { code: failure.status, stderr: String(failure.stderr) };
    }
  }

  it('is carried by the runner', () => {
    expect(guard).not.toBe('');
  });

  it('passes the build output as it is: JavaScript, CSS and HTML only', () => {
    const files = { 'server/index.mjs': 'export {}', 'server/server.mjs': 'export {}', 'browser/index.html': '<!doctype html>' };
    expect(runGuard('x86_64', files).code).toBe(0);
  });

  it('passes a binary built for the target', () => {
    expect(runGuard('x86_64', { 'server/node_modules/addon/addon.node': elf(X86_64) }).code).toBe(0);
  });

  it('fails on an addon built for another architecture and names it', () => {
    const result = runGuard('x86_64', { 'server/node_modules/addon/addon.node': elf(AARCH64) });
    expect(result.code).toBe(1);
    expect(result.stderr).toMatch(/another architecture than x86_64: .*addon\.node/);
  });

  it('fails on a shared library for another architecture', () => {
    const files = { 'server/node_modules/@img/sharp-libvips-linuxmusl-x64/lib/libvips-cpp.so.8.17.3': elf(X86_64) };
    expect(runGuard('aarch64', files).code).toBe(1);
    expect(runGuard('x86_64', files).code).toBe(0);
  });

  it('passes a prebuilds directory that holds a binary for the target among others', () => {
    const files = {
      'server/node_modules/pkg/prebuilds/linux-arm64/pkg.musl.node': elf(AARCH64),
      'server/node_modules/pkg/prebuilds/linux-x64/pkg.musl.node': elf(X86_64),
      'server/node_modules/pkg/prebuilds/darwin-arm64/pkg.node': Uint8Array.from([0xcf, 0xfa, 0xed, 0xfe]),
    };
    expect(runGuard('x86_64', files).code).toBe(0);
    expect(runGuard('aarch64', files).code).toBe(0);
  });

  it('fails on a prebuilds directory without a binary for the target', () => {
    const result = runGuard('x86_64', { 'server/node_modules/pkg/prebuilds/linux-arm64/pkg.musl.node': elf(AARCH64) });
    expect(result.code).toBe(1);
    expect(result.stderr).toMatch(/pkg\/prebuilds/);
  });

  it('passes a prebuilds directory without any Linux binary: no cross-build matter', () => {
    const files = {
      'server/node_modules/pkg/prebuilds/darwin-arm64/pkg.node': Uint8Array.from([0xcf, 0xfa, 0xed, 0xfe]),
      'server/node_modules/pkg/prebuilds/win32-x64/pkg.node': new TextEncoder().encode('MZ'),
    };
    expect(runGuard('x86_64', files).code).toBe(0);
  });

  it('skips files that are no ELF, and architectures it does not know', () => {
    expect(runGuard('x86_64', { 'server/chunk.so.map': '{}' }).code).toBe(0);
    expect(runGuard('s390x', { 'server/node_modules/addon/addon.node': elf(AARCH64) }).code).toBe(0);
  });
});
