# Migration Guide: next — the runtime image moves to Node 24.22.3 (CVE-2026-111497 and the November security release)

The Dockerfile's base image and `engines.node` change. The app's code does not.

**The image pinned Node 24.18.0.** All three stages of the Dockerfile used
`node:24-alpine@sha256:a0b9bf06…`, which is Node 24.18.0 from July 2026. It predates two Node security releases:

- **2026-10-20**, among others **CVE-2026-111497**, an out-of-bounds write in the Brotli decoder ("Node2Shell"),
  listed in CISA's catalogue of exploited vulnerabilities. Fixed in 22.23.4, 24.22.1 and 26.12.1.
- **2026-11-10/11**, 17 new CVEs in the TLS server, HTTP/2 and the client. Fixed in 22.23.5, 24.22.3 and 26.13.1.

**Where the Brotli flaw is reachable.** Through request bodies on the API: nest-server runs Express 5, whose
body-parser inflates bodies sent with `Content-Encoding: br` through Node's Brotli decoder before any route or auth runs,
and a reverse proxy passes such bodies through. This app's SSR server parses no request bodies (`src/server.ts` mounts no
body parser, and the bug.lt endpoint reads the raw body), so that way is closed here. Through responses on both: Node's
`fetch` decodes `Content-Encoding: br` responses with the same decoder (measured: a `br` answer comes back as plain
text), so every server-side request of the SSR server, to the API or anywhere else, passes through it. The November
CVEs add the HTTP client the SSR server calls the API with.

**Now the image is Node 24.22.3**, pinned by tag and digest:

```dockerfile
FROM node:24.22.3-alpine@sha256:116b800c3754b440ee0aa3ed2f20f5bf3d99a554bfd9adeea09ea8017f6e85f5 AS deps
```

Docker uses the digest; the version tag keeps the Node version readable in the file. `engines.node` in `package.json`
moves to the patched lines, `^22.23.5 || ^24.22.3 || >=26.13.1`. pnpm checks it for the project itself: an older
local Node (26.13.0 included) now gets `WARN Unsupported engine` on every install. Update the local Node.

| Project                                        | What to do                                                         |
| ---------------------------------------------- | ------------------------------------------------------------------ |
| Builds its image from the starter's Dockerfile | Steps 1 and 2                                                      |
| `lt fullstack` monorepo                        | Steps 1 and 2 for `projects/app`, and step 3 for the API, urgently |
| Has its own Dockerfile or base image           | Step 1 with your own FROM lines, then step 2                       |
| Runs without Docker                            | Step 2, and Node 24.22.3+ on the host                              |

## Upgrade steps (existing project)

In an `lt fullstack` monorepo, steps 1 and 2 happen in `projects/app/`, step 3 in `projects/api/`.

### 1. The Dockerfile

Replace every `FROM node:…` line of the three stages (`deps`, `builder`, `runner`) with the pinned image above. Keep
the stage names. Check that no `node:` image is left without a digest:

```bash
grep -n "FROM node" Dockerfile
```

### 2. `engines` and the local Node

In `package.json`:

```json
"engines": {
  "node": "^22.23.5 || ^24.22.3 || >=26.13.1"
}
```

Then update the local Node to a patched release (for example `fnm install 26 && fnm use 26`) and run `pnpm install`.
Update the Node requirement in your README if it names one.

### 3. The API image (`lt fullstack` monorepo)

The API is where the Brotli flaw is reachable, so its image matters most. Raise the three `FROM node:…` lines of
`projects/api/Dockerfile` (all of them; nest-server-starter has three) to the same pinned image as in step 1, rebuild
and deploy. nest-server's migration guide for its 12.12.2 release describes the API side in full,
including other runtimes that start the API. nest-server-starter carries the same change on `main` (`ef6097e`).

## Check it

```bash
docker build -t app-node-check .
docker run --rm --entrypoint node app-node-check -p process.version   # v24.22.3
grep -n "FROM node" ../api/Dockerfile                                  # monorepo: the API image too
pnpm run check
```