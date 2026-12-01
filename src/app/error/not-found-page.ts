import { Component, inject, REQUEST, RESPONSE_INIT } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { HlmButton } from '@lenne.tech/ng-base/ui';

import { rendersRequestedPath } from './requested-path';

/**
 * Every unknown path: a German 404 with a way back (the Nuxt template's `error.vue`), answered with HTTP 404.
 *
 * Only when the request asked for that path: as the target of a redirect (a signed-in visitor on
 * `/auth/login?redirect=/app/<unknown>`) the response stays the redirect, and the target answers 404 on its own request
 * (`requested-path.ts`, `tests/e2e/not-found.spec.ts`).
 */
@Component({
  imports: [HlmButton, RouterLink],
  selector: 'app-not-found-page',
  templateUrl: './not-found-page.html',
})
export class NotFoundPage {
  constructor() {
    const responseInit = inject(RESPONSE_INIT, { optional: true });
    if (!responseInit) {
      return;
    }
    const request = inject(REQUEST, { optional: true });
    // The URL the router rendered: by the time the page is created, `currentNavigation()` is already null and
    // `router.url` holds the target (measured during SSR on Angular 22.3). The request is read the way the router reads
    // it (`//` ends the path there), or `/x//y` would answer 200.
    const router = inject(Router);
    if (request && !rendersRequestedPath(request.url, router.url, (path) => router.serializeUrl(router.parseUrl(path)))) {
      return;
    }
    responseInit.status = 404;
  }
}
