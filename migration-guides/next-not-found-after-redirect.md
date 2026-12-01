# Migration Guide: next — a redirect to an unknown page stays a redirect

A change to the 404 page plus a small helper. The API does not change.

**A signed-in visitor on `/auth/login?redirect=/app/<unknown>` saw an empty browser error page.** `guestGuard` sends a
signed-in visitor on to the `redirect` target. When that target is unknown, the router renders `NotFoundPage`, which set
the response status to 404 through `RESPONSE_INIT`, also on this redirected navigation. The production server then
answered the login URL with status 404 together with a `Location` header and no body, on Angular 22.2 as on 22.3. A
browser does not follow a 404, so it showed its own error page. The dev server answered 500 instead ("Invalid redirect
status code: 404"), because Angular checks the redirect status only in dev mode. Stale deep links
in mails or bookmarks lead there.

**Now the 404 page sets the status only for the path the request asked for.** `rendersRequestedPath()`
(`src/app/error/requested-path.ts`) compares the request URL (`REQUEST`) with `Router.url`, reading the request the way the
router does: the router stops at `//`, so `/x//y` renders with `Router.url` `/x` and keeps its 404. On a redirect the two
differ: the login URL is answered with 302, and the unknown target answers 404 with the error page on its own request. A
direct request to an unknown path answers 404 as before. The comparison runs in linear time on the request URL; a
backtracking pattern there let a request with a long run of slashes stall the server (found in review, never shipped).

| Project                                          | What to do            |
| ------------------------------------------------ | --------------------- |
| Has the starter's `src/app/error/not-found-page` | Steps 1 and 2         |
| Has its own 404 page that sets `RESPONSE_INIT`   | Step 2 with your page |

## Upgrade steps (existing project)

In an `lt fullstack` monorepo, the steps happen in `projects/app/`. Vendor mode changes nothing here.

### 1. The helper

Take over `src/app/error/requested-path.ts` and `src/app/error/requested-path.spec.ts` from the starter.

### 2. The 404 page

In `src/app/error/not-found-page.ts`, set the status only when the page renders the requested path:

```ts
import { Component, inject, REQUEST, RESPONSE_INIT } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { rendersRequestedPath } from './requested-path';

export class NotFoundPage {
  constructor() {
    const responseInit = inject(RESPONSE_INIT, { optional: true });
    if (!responseInit) {
      return;
    }
    const request = inject(REQUEST, { optional: true });
    // By the time the page is created, `currentNavigation()` is already null and `router.url` holds the target.
    // The request is read the way the router reads it (`//` ends the path there), or `/x//y` would answer 200.
    const router = inject(Router);
    if (request && !rendersRequestedPath(request.url, router.url, (path) => router.serializeUrl(router.parseUrl(path)))) {
      return;
    }
    responseInit.status = 404;
  }
}
```

Use `Router.url`, not `router.currentNavigation()`: the navigation has ended when the page component is created, so
the latter is `null` and the check would never see the redirect. Pass the router's parse as the third argument, so a path with `//`
is compared the way the router read it.

### 3. The test (optional)

Take over `tests/e2e/not-found.spec.ts`: an unknown path answers 404, also with `//` in it, and
`/auth/login?redirect=%2Fapp%2Fgibt-es-nicht` with an auth-state cookie answers 302, then 404 on the target.

## Check it

```bash
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3001/gibt-es-nicht        # 404
# signed in (copy your auth-state cookie from the browser):
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' -b 'lt-auth-state=…' \
  'http://localhost:3001/auth/login?redirect=%2Fapp%2Fgibt-es-nicht'                # 302 …/app/gibt-es-nicht
```