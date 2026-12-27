# Compressed answers from the server

**What to do:** take over the files below when your app was generated before this version. Nothing changes for the API.

Nothing compressed the app's answers before: neither the server nor the reverse proxy in front of it. The landing page
sent about 1.2 MB. Now JavaScript, CSS and SVG go out as Brotli or gzip copies written by the build, and public HTML is
compressed per request. Pages with a session, `/app`, `/auth`, `/admin` and links with a token stay uncompressed on purpose
(BREACH, see `docs/security-headers.md`, "Compression").

## Steps

1. `pnpm add --save-exact compression@1.8.2` and `pnpm add -D --save-exact @types/compression@1.8.1`.
2. Copy `src/server/compression.ts` and `tests/unit/server/compression.test.ts`.
3. Take over `precompressAssets()` and its call in `scripts/build.mjs`, and its line in `scripts/build.d.mts`.
4. In `src/server.ts` register `precompressedAssets(browserDistFolder)` right before `express.static()`, and
   `compressPublicHtml()` right before `ltAngularRequestHandler()`, after the API proxy.
5. **Check your own public pages.** A page with a secret in its path (`/invite/<token>`) has to be excluded in
   `isPublicHtmlRequest()`. A cookie of your own that holds only a display setting goes into `HARMLESS_COOKIES`;
   without that entry its visitors get uncompressed HTML.

If a proxy or CDN in front of the app compresses, switch that off for the app's HTML. It leaves an answer with
`Content-Encoding` alone, but it would compress exactly the pages this server sends uncompressed on purpose.

## Also new: `/llms.txt` and `/.well-known/ard.json`

An overview of the site for AI assistants and the catalog that names it, in production only. Copy
`src/server/seo-routes.ts` and the two routes in `src/server.ts`. The sitemap's pages now come from `PUBLIC_PAGES`: a
project that extended `SITEMAP_PATHS` moves its paths there and gives each a title and one sentence.

## Check

```bash
pnpm run build && node .output/server/index.mjs
curl -s -o /dev/null -D - -H 'Accept-Encoding: br' http://localhost:3001/ | grep -i content-encoding            # br
curl -s -o /dev/null -D - -H 'Accept-Encoding: br' http://localhost:3001/auth/login | grep -i content-encoding  # nothing
```