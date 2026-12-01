/**
 * `rendersRequestedPath()`: whether the server renders the path the request asked for, or got there by a redirect.
 * `NotFoundPage` answers 404 only in the first case (`tests/e2e/not-found.spec.ts` checks both in the browser).
 */
import { DefaultUrlSerializer } from '@angular/router';

import { rendersRequestedPath } from './requested-path';

/** What `NotFoundPage` passes: the router's own parse and serialization of a path. */
const serializer = new DefaultUrlSerializer();
const asRouter = (path: string): string => serializer.serialize(serializer.parse(path));

describe('rendersRequestedPath', () => {
  it('is true for the path the request asked for, with or without query and origin', () => {
    expect(rendersRequestedPath('http://localhost:3001/gibt-es-nicht', '/gibt-es-nicht')).toBe(true);
    expect(rendersRequestedPath('http://localhost:3001/app/x?tab=1', '/app/x')).toBe(true);
    expect(rendersRequestedPath('/app/x', '/app/x?tab=2#top')).toBe(true);
  });

  it('ignores a trailing slash and encoding differences', () => {
    expect(rendersRequestedPath('http://localhost:3001/app/x/', '/app/x')).toBe(true);
    expect(rendersRequestedPath('http://localhost:3001/app/m%C3%BCller', '/app/müller')).toBe(true);
  });

  it('is false when the router got there through a redirect', () => {
    expect(rendersRequestedPath('http://localhost:3001/auth/login?redirect=%2Fapp%2Fgibt-es-nicht', '/app/gibt-es-nicht')).toBe(false);
  });

  it('keeps the 404 (true) when a path cannot be decoded', () => {
    expect(rendersRequestedPath('http://localhost:3001/app/%E0%A4%A', '/app/x')).toBe(true);
  });

  it('reads the request the way the router does, so a double slash keeps its 404', () => {
    // The router stops at `//`: `/x//y` renders `NotFoundPage` with `Router.url` `/x`. Compared raw, that looked like a
    // redirect and the page answered 200.
    expect(rendersRequestedPath('http://localhost:3001/x//y', '/x', asRouter)).toBe(true);
    expect(rendersRequestedPath('http://localhost:3001/auth/login?redirect=%2Fapp%2Fgibt-es-nicht', '/app/gibt-es-nicht', asRouter)).toBe(false);
  });

  it('stays linear on a long run of slashes (no request can stall the server)', () => {
    const url = 'http://localhost:3001/a' + '/'.repeat(16_000) + 'b';
    const started = performance.now();
    expect(rendersRequestedPath(url, '/a', asRouter)).toBe(true);
    expect(rendersRequestedPath(url + '/', '/a' + '/'.repeat(16_000) + 'b')).toBe(true);
    expect(performance.now() - started).toBeLessThan(50);
  });
});
