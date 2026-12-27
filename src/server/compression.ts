import { existsSync, readdirSync } from 'node:fs';
import { sep } from 'node:path';
import { constants } from 'node:zlib';

import compression from 'compression';
import type { RequestHandler } from 'express';

import { isNoindexPath } from './seo-routes';

/**
 * Compressed answers, because nothing in front of this server compresses (the reverse proxy leaves it off on purpose:
 * it cannot tell a public page from one with a session).
 *
 * - JavaScript, CSS and SVG: `scripts/build.mjs` writes `.br` and `.gz` next to each file, `precompressedAssets()` picks.
 * - HTML: compressed per request, but only where the page can hold no secret. BREACH reads a secret out of the SIZE of a
 *   compressed page that also contains text from the request, so a page that may belong to a session is sent as it is.
 * - Everything else (API answers through the `/api` proxy, downloads) is left alone.
 */

/** Cookies that hold a display setting only. Any other cookie counts as a session, whatever its name or prefix. */
const HARMLESS_COOKIES: ReadonlySet<string> = new Set(['lt-color-mode', 'sidebar_state']);

/** Query parameters that make a link personal (`?token=`, `?inviteToken=`, `?code=`, `?api_key=`). */
const SECRET_PARAMETER = /token|code|key|secret|password|signature|otp/i;

/** The encodings in the order the server prefers them; the file extension each one is stored under. */
const ENCODINGS = [
  ['br', '.br'],
  ['gzip', '.gz'],
] as const;

/**
 * Whether the HTML for this request may be compressed: a public path, no cookie but the display settings, no secret in
 * the query. A project with secrets in the PATH of a public page (`/invite/<token>`) has to exclude that path here.
 *
 * @param url Path and query of the request (`req.url`).
 * @param cookieHeader The raw `Cookie` header.
 */
export function isPublicHtmlRequest(url: string, cookieHeader: string | undefined): boolean {
  const cookies = (cookieHeader ?? '').split(';').map((cookie) => cookie.split('=')[0]?.trim() ?? '');
  if (cookies.some((name) => name && !HARMLESS_COOKIES.has(name))) {
    return false;
  }
  const [rawPath = '', ...query] = url.split('?');
  let path: string;
  try {
    path = decodeURIComponent(rawPath).replace(/^\/+/, '/');
  } catch {
    return false;
  }
  return !isNoindexPath(path) && ![...new URLSearchParams(query.join('?')).keys()].some((name) => SECRET_PARAMETER.test(name));
}

/** Compresses public HTML (see `isPublicHtmlRequest`). Register it right before the Angular handler. */
export function compressPublicHtml(): RequestHandler {
  return compression({
    // Quality 5: close to the smallest size at a fraction of the time of 11, which is for files compressed once.
    brotli: { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } },
    filter: (req, res) => String(res.getHeader('content-type') ?? '').includes('text/html') && isPublicHtmlRequest(req.url ?? '', req.headers.cookie),
  });
}

/**
 * Hands the request for a file on to its `.br` or `.gz` copy. Register it right before `express.static()` of the same
 * folder, which then answers with caching, ETag and HEAD as for any file. The list of copies is read once at the start:
 * a request can only reach a file that is in it. Without copies (`ng serve`) it does nothing.
 */
export function precompressedAssets(folder: string): RequestHandler {
  const files = new Set(existsSync(folder) ? readdirSync(folder, { recursive: true }).map((file) => `/${String(file).split(sep).join('/')}`) : []);
  return (req, res, next) => {
    const { path } = req;
    const copies = ENCODINGS.filter(([, extension]) => files.has(path + extension));
    if (!files.has(path) || copies.length === 0 || (req.method !== 'GET' && req.method !== 'HEAD')) {
      next();
      return;
    }
    res.vary('Accept-Encoding');
    const match = copies.find(([encoding]) => req.acceptsEncodings(encoding));
    if (match) {
      const [encoding, extension] = match;
      res.type(path.slice(path.lastIndexOf('.')));
      res.setHeader('Content-Encoding', encoding);
      req.url = path + extension;
    }
    next();
  };
}
