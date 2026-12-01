/**
 * Whether the server renders the path the request asked for. `false` means the router got there through a redirect,
 * for example `guestGuard` sending a signed-in visitor from `/auth/login?redirect=/app/<unknown>` on to that path.
 *
 * `NotFoundPage` sets the status 404 only when this is true. On a redirect the response must stay a redirect: with 404
 * the server sent the status together with the `Location` header, and a browser does not follow a 404 (it showed its own
 * empty error page). The target then answers 404 on its own request.
 *
 * Both paths go through `normalize` first. `NotFoundPage` passes the router's own parse and serialization, because the
 * router reads a path differently from the URL standard: it stops at `//`, so `/x//y` renders with `Router.url` `/x`.
 * Compared raw, that looked like a redirect and the page answered 200 instead of 404.
 *
 * Then the decoded paths are compared, ignoring query, hash and trailing slashes. Everything here runs in linear time on
 * the request URL, which anybody controls: a backtracking pattern on a long run of slashes stalled the server.
 * A path that cannot be read or decoded counts as the requested one, so the page keeps its 404.
 *
 * @param requestUrl The URL of the server request (`REQUEST.url`, absolute or a path).
 * @param renderedUrl The URL the router rendered the page for (`Router.url` while the page is created).
 * @param normalize Reads a path the way the router does; by default the path is taken as it is.
 */
export function rendersRequestedPath(requestUrl: string, renderedUrl: string, normalize: (path: string) => string = (path) => path): boolean {
  try {
    return pathOf(requestUrl, normalize) === pathOf(renderedUrl, normalize);
  } catch {
    return true;
  }
}

function pathOf(url: string, normalize: (path: string) => string): string {
  const path = decodeURIComponent(pathnameOf(normalize(pathnameOf(url))));
  let end = path.length;
  while (end > 1 && path[end - 1] === '/') {
    end--;
  }
  return path.slice(0, end);
}

/** The still encoded path of a URL or path. A path is appended to a fixed origin, so `//x` stays a path, not a host. */
function pathnameOf(url: string): string {
  return (url.startsWith('/') ? new URL(`http://localhost${url}`) : new URL(url)).pathname;
}
