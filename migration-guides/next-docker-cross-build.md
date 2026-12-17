# Migration Guide: the app image builds on the build machine's platform

A change to the Dockerfile. The app's code does not change, and neither does the image a build for the machine's own
platform produces. Same change as the Nuxt template (nuxt-base-starter, `next-docker-cross-build.md`).

**Up to now every stage ran on the target platform.** A multi-platform build
(`docker buildx build --platform linux/amd64,linux/arm64`) ran `pnpm install` and `ng build` once per platform, the
foreign one under emulation, and `--platform linux/amd64` on an arm64 machine (Apple silicon) emulated the whole
build. Linux CI runners emulate with QEMU, which costs far more than Rosetta on a Mac: a project on the stack measured
800 s instead of 82 s for its emulated arm64 frontend build, and the emulated build hung every few releases until the
job timed out.

**Now `deps` and `builder` run on the build platform** (`FROM --platform=$BUILDPLATFORM`), only the runner on the
target. BuildKit runs the two stages once and natively, also for several targets. Measured on the starter with Docker
Desktop on Apple silicon (2026-12-17): `docker buildx build --platform linux/amd64,linux/arm64` ran `pnpm install`
(77 s) and `ng build` (30 s) once, as `linux/arm64`, and only the runner once per platform; both images started,
reported `x64` and `arm64`, turned healthy and answered `/` with 200.

That is safe because `.output` is JavaScript, CSS and HTML: esbuild bundles every server dependency. The exception is
a native addon a project keeps external (`externalDependencies` in `angular.json`) and copies into `.output`: built on
the build platform, it has the build machine's architecture. A guard in the runner fails the build in that case,
instead of a container that boots and fails on the first request that loads the addon.

| Project                                                    | What to do                                                                                    |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Builds the app with the starter's Dockerfile               | Steps 1 to 3                                                                                  |
| The same, with a native addon in `.output`                 | Steps 1 to 3, then "Native addons" below                                                      |
| Builds only for the platform of its CI runner (amd64 only) | Optional: the image stays the same. Worth it for anyone who builds on Apple silicon for amd64 |
| Builds from an image of its own                            | Nothing                                                                                       |

In an `lt fullstack` monorepo steps 1 and 2 change `projects/app/`, and step 3 builds from the monorepo root (see
there). The API image (`projects/api/Dockerfile`) is a file of its own and not part of this guide.

**Requirement: BuildKit.** It is the default builder since Docker 23, and `docker compose build` and
`docker buildx build` always use it. The legacy builder (`DOCKER_BUILDKIT=0`) leaves `$BUILDPLATFORM` empty and stops
at the first `FROM` with `failed to parse platform : "" is an invalid OS component` (measured with Docker 29).

## Upgrade steps (existing project)

### 1. The `FROM` lines of `deps` and `builder`

Put `--platform=$BUILDPLATFORM` in front of the image, and leave the runner's `FROM` as it is:

```dockerfile
FROM --platform=$BUILDPLATFORM node:24.24.0-alpine@sha256:0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4 AS deps
…
FROM --platform=$BUILDPLATFORM node:24.24.0-alpine@sha256:0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4 AS builder
…
FROM node:24.24.0-alpine@sha256:0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4 AS runner
```

The digest has to be the multi-platform index (the one above is: amd64 and arm64). A digest of a single platform's
manifest pins that platform, whatever `--platform` says.

### 2. The guard in the runner

Copy the `RUN` block that starts with `# Cross-build guard.` from the starter's `Dockerfile` into the runner stage,
directly after `COPY --from=builder … .output ./.output`, and `tests/unit/dockerfile-cross-build.test.ts`, which runs
it against synthetic ELF headers.

The guard reads the ELF header of every `*.node`, `*.so` and `*.so.*` file in `.output` and fails when one is built for
another architecture than the stage (`uname -m`, which under emulation reports the target). A `prebuilds/` directory
(node-gyp-build) ships one binary per platform and picks the matching one at runtime, so there one binary for the
target is enough; one without any Linux binary passes. Files that are no ELF and architectures other than x86_64 and
aarch64 are not checked.

A test of your own that cuts stages out of the Dockerfile with `^FROM \S+ AS <name>` no longer matches `deps` and
`builder`, and may skip without an error. Allow flags in the pattern: `^FROM (?:--\S+ )*\S+ AS <name>`. The starter's
own tests match `FROM` lines with `^FROM\s` and are not affected.

### 3. Check

```bash
pnpm run build && find .output -name '*.node' -o -name '*.so' -o -name '*.so.*'
```

No output: nothing in the image depends on the architecture, and the cross-build needs nothing more. Then build for
the other platform and start it (on Apple silicon, for example):

```bash
docker buildx build --platform linux/amd64 -t app:amd64 --load .
# lt fullstack monorepo: from the monorepo root, not from projects/app/ (the lt CLI moves `packageManager` and the
# lockfile to the root, so a build in projects/app/ finds neither)
docker buildx build --platform linux/amd64 -f projects/app/Dockerfile --build-arg APP_DIR=projects/app -t app:amd64 --load .
docker run --rm -d --name app-amd64 -e NG_PUBLIC_SITE_URL=http://localhost:3999 \
  -e NG_API_URL=http://127.0.0.1:9 -e NG_PUBLIC_API_URL=http://127.0.0.1:9 app:amd64
docker exec app-amd64 node -p process.arch                     # x64
docker inspect -f '{{.State.Health.Status}}' app-amd64         # healthy (after up to 20 s)
docker rm -f app-amd64
```

`http://127.0.0.1:9` refuses at once, so the page renders without an API; with a real API, point both at one the
container can reach. Never at `http://localhost:3000`: inside the container that is the app itself, and every render
waits on its own request until the health check times out (measured: `unhealthy` on both platforms).

In the build log the `deps` and `builder` steps carry the build platform (`[linux/arm64 …]`), the runner steps the
target.

## Native addons

A project that copies a native addon into `.output` gets it for the build machine's architecture, and the guard then
stops a build for another platform. The fix is a stage on `$BUILDPLATFORM` that installs the binaries for the target
(`ARG TARGETARCH` in that stage; npm wants `x64` where `TARGETARCH` says `amd64`, for example
`npm install <pkg>@<version> --os=linux --cpu=<x64|arm64> --libc=musl`) and copies them over the built ones. The guard
needs no change afterwards: the copied binaries are built for the target, so it passes.