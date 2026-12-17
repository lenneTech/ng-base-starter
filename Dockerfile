# Production image for the Angular SSR app. Works in both monorepo and standalone mode.
#
# Monorepo (build context = monorepo root):
#   docker build -f projects/app/Dockerfile --build-arg APP_DIR=projects/app \
#     --build-arg APP_VERSION_COMMIT=$CI_COMMIT_SHA --build-arg APP_VERSION_BUILD=$CI_PIPELINE_IID .
# Standalone (build context = the app repo root, APP_DIR defaults to .):
#   docker build --build-arg APP_VERSION_COMMIT=$CI_COMMIT_SHA --build-arg APP_VERSION_BUILD=$CI_PIPELINE_IID .
#
# Nothing is baked into the bundle: every NG_* value (API URL, site URL, stage, analytics host)
# is read by the server at request time, so one image promotes unchanged across stages.

ARG APP_DIR=.

# Base image: the version tag is for reading (Docker uses the digest). Node 24.24.0 carries the security releases of
# 2026-10-20 (CVE-2026-111497, Brotli decoder, exploited in the wild; Node's fetch decodes `br` responses of every
# server-side request), 2026-11-10 (TLS server, HTTP/2, HTTP client) and 2026-12-07 (TLS client certificate and
# hostname checks, HTTP/2). Raise tag and digest together, and never below a Node security release. The digest is the
# multi-platform index (linux/amd64 and linux/arm64), which the cross-build below needs.
#
# Cross-build: `deps` and `builder` run on the platform of the machine that builds (`--platform=$BUILDPLATFORM`), only
# the runner on the platform the image is for. A multi-platform build (`docker buildx build --platform
# linux/amd64,linux/arm64`) therefore installs and builds once, natively, instead of running `pnpm install` and
# `ng build` under emulation once per platform, and `--platform linux/amd64` on an arm64 machine (Apple silicon)
# emulates only the runner. A build for the machine's own platform is unchanged. This works because `.output` is
# JavaScript, CSS and HTML: esbuild bundles every server dependency, so the only architecture-bound files would be
# native addons a project leaves external (`externalDependencies` in angular.json) and copies into `.output`. The
# template has none, and the guard in the runner stage fails the build when one for another architecture arrives there.
# Needs BuildKit, the default builder since Docker 23 and the one `docker compose build` and `docker buildx build`
# use. The legacy builder (`DOCKER_BUILDKIT=0`) leaves $BUILDPLATFORM empty and stops with `failed to parse platform`.

# Stage 1: Install dependencies
FROM --platform=$BUILDPLATFORM node:24.24.0-alpine@sha256:0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4 AS deps
WORKDIR /app

# Copy every package.json (+ the workspace files) so pnpm resolves deps in both monorepo
# (multiple project manifests) and standalone (a single root manifest) mode. `patches/` carries
# the files `patchedDependencies` in `pnpm-workspace.yaml` points at; absent is fine,
# present-but-uncopyable fails loudly (no `|| true` on that step).
COPY . /tmp/src
RUN find /tmp/src -maxdepth 3 -name "package.json" -not -path "*/node_modules/*" \
      -exec sh -c 'dir=$(dirname "$1" | sed "s|^/tmp/src|.|"); mkdir -p "/app/$dir"; cp "$1" "/app/$dir/"' _ {} \; \
    && cp -f /tmp/src/pnpm-lock.yaml /app/ 2>/dev/null || true \
    && cp -f /tmp/src/pnpm-workspace.yaml /app/ 2>/dev/null || true \
    && cp -f /tmp/src/.npmrc /app/ 2>/dev/null || true \
    && { [ ! -d /tmp/src/patches ] || cp -rf /tmp/src/patches /app/; } \
    && rm -rf /tmp/src

# Provision the exact pnpm declared in package.json (single source of truth). No corepack:
# Node >= 25 no longer ships it. The +sha512 suffix is stripped; npm enforces registry
# integrity for the tarball itself.
RUN npm install -g "$(node -p "require('./package.json').packageManager.split('+')[0]")"

# Install dependencies (--ignore-scripts prevents simple-git-hooks errors in Docker)
RUN pnpm install --frozen-lockfile --ignore-scripts

# Stage 2: Build (on the build platform too, see the cross-build note at the top)
FROM --platform=$BUILDPLATFORM node:24.24.0-alpine@sha256:0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4 AS builder
ARG APP_DIR=.
WORKDIR /app

COPY --from=deps /app ./
COPY ${APP_DIR}/ ./${APP_DIR}/

RUN npm install -g "$(node -p "require('./package.json').packageManager.split('+')[0]")"

# The build CONTEXT ROOT `.dockerignore` is the primary filter (lt-monorepo ships one). This
# cleanup is the secondary guard for build artefacts that must never reach the image even if
# that file is missing: a stale `.output`/`.angular` and a developer's `.env`.
# Build by workspace DIRECTORY, not by package name: `pnpm --filter <name>` exits 0 when
# nothing matches, which would silently skip the build.
RUN cd ${APP_DIR} \
    && rm -rf .output .output-* .angular .env .env.* \
    && NG_OUTPUT_DIR=.output pnpm run build

# Stage 3: Production runner. No `--platform`: it runs on the platform the image is built for.
FROM node:24.24.0-alpine@sha256:0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4 AS runner
ARG APP_DIR=.
WORKDIR /app
# Pin the listen address: HOST=0.0.0.0 makes the server reachable from outside the container;
# compose maps host 3001 -> container 3000.
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000

# Non-root user
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001

# The Angular SSR output is self-contained (esbuild bundles every server dependency).
COPY --from=builder --chown=nodejs:nodejs /app/${APP_DIR}/.output ./.output

# Cross-build guard. The builder ran on the build platform, so a native addon a project copies into `.output`
# (`*.node`, or a shared library) would be compiled for the build machine. On another target the server boots, and
# the first request that loads the addon fails. This stage runs on the target, so `uname -m` names its architecture:
# every ELF file of those names must be built for it (e_machine 62 = x86_64, 183 = aarch64; other architectures are
# not checked). A `prebuilds/` directory (node-gyp-build) ships one binary per platform and loads the matching one at
# runtime, so there one ELF for the target is enough; one without any ELF (no Linux build at all) passes. A project
# that needs such an addon installs its binaries for $TARGETARCH in a stage of its own and copies them over the built
# ones; this check then passes by itself. tests/unit/dockerfile-cross-build.test.ts runs it against synthetic headers.
RUN case "$(uname -m)" in x86_64) want=62 ;; aarch64) want=183 ;; *) want= ;; esac; \
    elf() { [ "$(od -An -tx1 -N4 "$1" | tr -d ' \n')" = 7f454c46 ]; }; \
    fits() { [ "$(od -An -tu2 -j18 -N2 "$1" | tr -d ' \n')" = "$want" ]; }; \
    wrong=; \
    if [ -n "$want" ]; then \
      for f in $(find .output -type f \( -name '*.node' -o -name '*.so' -o -name '*.so.*' \) ! -path '*/prebuilds/*'); do \
        if elf "$f" && ! fits "$f"; then wrong="$wrong $f"; fi; \
      done; \
      for d in $(find .output -type d -name prebuilds); do \
        linux=; ok=; \
        for f in $(find "$d" -type f -name '*.node'); do if elf "$f"; then linux=1; if fits "$f"; then ok=1; fi; fi; done; \
        if [ -n "$linux" ] && [ -z "$ok" ]; then wrong="$wrong $d"; fi; \
      done; \
    fi; \
    if [ -n "$wrong" ]; then \
      echo "Native binaries in .output are built for another architecture than $(uname -m):$wrong" >&2; \
      echo "Install them for the target in a stage of their own (see the cross-build note at the top)." >&2; \
      exit 1; \
    fi

# Build identity for /app/admin/system, which compares it against the API's GET /meta to spot
# a stale container after a partial rollout. Injected at RUNTIME, which keeps the expensive build
# layer cacheable. APP_VERSION_COMMIT is the arg name docker-compose.yml already passes; the
# server falls back to it when a platform exports NG_PUBLIC_APP_COMMIT as an empty string.
ARG APP_VERSION_COMMIT=unknown
ENV NG_PUBLIC_APP_COMMIT=$APP_VERSION_COMMIT \
    APP_VERSION_COMMIT=$APP_VERSION_COMMIT
# Build number for people: the CI pipeline counter (the cluster deploy pipeline passes it; with
# docker compose, the app service's build args need APP_VERSION_BUILD). /api/build-identity and
# /app/admin/system then show the version as <Major>.<Minor>.<Build>; the commit above stays what
# is compared. Runtime-injected and platform-proof like the commit; empty for a local build, which
# keeps the package.json version.
ARG APP_VERSION_BUILD=
ENV NG_PUBLIC_APP_BUILD=$APP_VERSION_BUILD \
    APP_VERSION_BUILD=$APP_VERSION_BUILD

USER nodejs
EXPOSE 3000

# Container-level liveness probe on a real render. Alpine has no curl; busybox `wget` is built
# in. `127.0.0.1` is in the SSR engine's allowed hosts (angular.json `security.allowedHosts`).
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 \
    CMD wget -qO- http://127.0.0.1:3000/ >/dev/null 2>&1 || exit 1

CMD ["node", ".output/server/index.mjs"]
