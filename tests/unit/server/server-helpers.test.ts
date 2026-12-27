/**
 * Contract tests for the small server decisions `src/server.ts` applies: allowed hosts (Angular's SSRF
 * guard), robots.txt/sitemap.xml/X-Robots-Tag, the HTML no-cache headers and the build identity.
 */
import { describe, expect, it } from 'vitest';

import { SITE_DESCRIPTION, SITE_NAME } from '../../../src/app/shared/site';
import { resolveAllowedHosts } from '../../../src/server/allowed-hosts';
import { resolveListenAddress } from '../../../src/server/listen-address';
import { dropUntrustedProxyHeaders, resolveTrustProxyHeaders } from '../../../src/server/proxy-headers';
import { buildArdManifest, buildLlmsTxt, buildRobotsTxt, buildSitemapXml, isNoindexPath, NOINDEX_VALUE, PUBLIC_PAGES, robotsTagFor } from '../../../src/server/seo-routes';
import { starterRuntimeConfig } from '../../../src/server/starter-runtime-config';

describe('starterRuntimeConfig (the starter values next to ng-base runtime config)', () => {
  it('passes the Plausible host on, trimmed', () => {
    expect(starterRuntimeConfig({ NG_PUBLIC_PLAUSIBLE_API_HOST: '  https://plausible.example.com ' })).toEqual({
      authSilentProvider: '',
      plausibleApiHost: 'https://plausible.example.com',
    });
  });

  it('has no host without the variable or with blanks only, so no tracker starts and nothing falls back to plausible.io', () => {
    expect(starterRuntimeConfig({})).toEqual({ authSilentProvider: '', plausibleApiHost: '' });
    expect(starterRuntimeConfig({ NG_PUBLIC_PLAUSIBLE_API_HOST: '   ' })).toEqual({ authSilentProvider: '', plausibleApiHost: '' });
  });

  it('ignores the Nuxt variable names, which an Angular image never reads', () => {
    expect(starterRuntimeConfig({ NUXT_PLAUSIBLE_API_URL: 'https://plausible.example.com', NUXT_PUBLIC_AUTH_SILENT_PROVIDER: 'microsoft' })).toEqual({
      authSilentProvider: '',
      plausibleApiHost: '',
    });
  });

  it('passes the provider of the silent sign-in on, trimmed; empty means off', () => {
    expect(starterRuntimeConfig({ NG_PUBLIC_AUTH_SILENT_PROVIDER: ' microsoft ' })).toEqual({ authSilentProvider: 'microsoft', plausibleApiHost: '' });
    expect(starterRuntimeConfig({ NG_PUBLIC_AUTH_SILENT_PROVIDER: '   ' })).toEqual({ authSilentProvider: '', plausibleApiHost: '' });
  });
});

describe('resolveListenAddress (where the built server listens)', () => {
  it('defaults to 3001, the app port of the backend contract, so a local run never collides with the API on 3000', () => {
    expect(resolveListenAddress({})).toEqual({ host: undefined, port: 3001 });
  });

  it('takes PORT and HOST from the environment (the image sets PORT=3000, HOST=0.0.0.0)', () => {
    expect(resolveListenAddress({ HOST: ' 0.0.0.0 ', PORT: '3000' })).toEqual({ host: '0.0.0.0', port: 3000 });
  });

  it('ignores an unusable PORT and a blank HOST', () => {
    expect(resolveListenAddress({ HOST: '  ', PORT: 'abc' })).toEqual({ host: undefined, port: 3001 });
  });
});

describe('resolveAllowedHosts', () => {
  it('adds the host of the site URL, so a deployed stage is not answered with 400', () => {
    expect(resolveAllowedHosts({ NG_PUBLIC_SITE_URL: 'https://shop.example.com/' })).toEqual(['shop.example.com']);
  });

  it('merges NG_ALLOWED_HOSTS, which Angular would ignore once the engine gets its own list', () => {
    expect(resolveAllowedHosts({ NG_ALLOWED_HOSTS: ' www.example.com, *.preview.example.com ,', NG_PUBLIC_SITE_URL: 'https://example.com' })).toEqual([
      'www.example.com',
      '*.preview.example.com',
      'example.com',
    ]);
  });

  it('adds nothing for an unset or invalid site URL, and never a wildcard of its own', () => {
    expect(resolveAllowedHosts({})).toEqual([]);
    expect(resolveAllowedHosts({ NG_PUBLIC_SITE_URL: 'not a url' })).toEqual([]);
  });
});

describe('resolveTrustProxyHeaders (the forwarded headers SSR believes)', () => {
  it('believes the forwarded host and scheme by default, what Traefik and Caddy send', () => {
    expect(resolveTrustProxyHeaders({})).toEqual(['x-forwarded-host', 'x-forwarded-proto']);
  });

  it("takes NG_TRUST_PROXY_HEADERS instead, Angular's own variable, which the engine ignores once it gets a list", () => {
    expect(resolveTrustProxyHeaders({ NG_TRUST_PROXY_HEADERS: ' X-Forwarded-Proto, forwarded ,x-forwarded-proto' })).toEqual(['x-forwarded-proto', 'forwarded']);
  });

  it('keeps the default for a blank NG_TRUST_PROXY_HEADERS', () => {
    expect(resolveTrustProxyHeaders({ NG_TRUST_PROXY_HEADERS: ' , ' })).toEqual(['x-forwarded-host', 'x-forwarded-proto']);
  });
});

describe('dropUntrustedProxyHeaders (what Angular would drop anyway, with two log lines per header and request)', () => {
  /** What Traefik adds to a request on a deployed stage. */
  const TRAEFIK = {
    'x-forwarded-for': '203.0.113.7',
    'x-forwarded-host': 'shop.example.com',
    'x-forwarded-port': '443',
    'x-forwarded-proto': 'https',
    'x-forwarded-server': 'traefik-6d5f',
    'x-real-ip': '203.0.113.7',
  };

  it('keeps the trusted forwarded headers and every ordinary one, and drops the other forwarded headers', () => {
    const headers = { ...TRAEFIK, cookie: 'session=1', forwarded: 'for=203.0.113.7;proto=https', host: 'shop.example.com' };

    dropUntrustedProxyHeaders(headers, resolveTrustProxyHeaders({}));

    expect(headers).toEqual({
      cookie: 'session=1',
      host: 'shop.example.com',
      'x-forwarded-host': 'shop.example.com',
      'x-forwarded-proto': 'https',
      'x-real-ip': '203.0.113.7',
    });
  });

  it('drops the forwarded host too when NG_TRUST_PROXY_HEADERS trusts the scheme alone', () => {
    const headers = { ...TRAEFIK, host: 'shop.example.com' };

    dropUntrustedProxyHeaders(headers, resolveTrustProxyHeaders({ NG_TRUST_PROXY_HEADERS: 'x-forwarded-proto' }));

    expect(headers).toEqual({ host: 'shop.example.com', 'x-forwarded-proto': 'https', 'x-real-ip': '203.0.113.7' });
  });
});

describe('robots and sitemap', () => {
  it('keeps /app, /auth and /admin out of the index, on the path and below it', () => {
    for (const path of ['/app', '/app/settings/security', '/auth/login', '/admin']) {
      expect(isNoindexPath(path), path).toBe(true);
      expect(robotsTagFor(path, 'production'), path).toBe(NOINDEX_VALUE);
    }
  });

  it('does not match a prefix inside another word', () => {
    expect(isNoindexPath('/application')).toBe(false);
    expect(isNoindexPath('/authors')).toBe(false);
  });

  it('lets the landing page be indexed in production only (an unset stage label is production)', () => {
    expect(robotsTagFor('/', 'production')).toBeNull();
    expect(robotsTagFor('/', undefined)).toBeNull();
    for (const env of ['local', 'development', 'test', 'ci']) {
      expect(robotsTagFor('/', env), env).toBe(NOINDEX_VALUE);
    }
  });

  it('disallows the private areas in production and names the sitemap', () => {
    expect(buildRobotsTxt({ appEnv: 'production', siteUrl: 'https://example.com/path' })).toBe(
      'User-agent: *\nDisallow: /app\nDisallow: /auth\nDisallow: /admin\n\nSitemap: https://example.com/sitemap.xml\n',
    );
  });

  it('disallows everything on every other stage', () => {
    expect(buildRobotsTxt({ appEnv: 'test', siteUrl: 'https://test.example.com' })).toBe('User-agent: *\nDisallow: /\n');
  });

  it('lists only indexable paths, absolute to the site URL', () => {
    const xml = buildSitemapXml({ paths: ['/', '/app', '/pricing'], siteUrl: 'https://example.com' });
    expect(xml).toContain('<loc>https://example.com/</loc>');
    expect(xml).toContain('<loc>https://example.com/pricing</loc>');
    expect(xml).not.toContain('/app');
  });

  it('renders an empty urlset without a site URL instead of relative or guessed URLs', () => {
    expect(buildSitemapXml({ siteUrl: '' })).not.toContain('<url>');
  });
});

describe('llms.txt and ard.json (what AI assistants read)', () => {
  const live = { appEnv: 'production', siteUrl: 'https://example.com/path' };

  it('names the site and links the public pages of the sitemap, absolute to the site URL', () => {
    const text = buildLlmsTxt(live) ?? '';
    expect(text.startsWith(`# ${SITE_NAME}\n\n> ${SITE_DESCRIPTION}\n`)).toBe(true);
    for (const page of PUBLIC_PAGES) {
      expect(text).toContain(`- [${page.title}](https://example.com${page.path}): ${page.description}`);
      expect(buildSitemapXml(live)).toContain(`<loc>https://example.com${page.path}</loc>`);
    }
  });

  it('never lists a private page', () => {
    const pages = ['/preise', '/app', '/auth/login'].map((path) => ({ description: 'Text.', path, title: path }));
    const text = buildLlmsTxt({ ...live, pages }) ?? '';
    expect(text).toContain('https://example.com/preise');
    expect(text).not.toMatch(/\/(?:app|auth)/);
  });

  it('points the catalog to llms.txt', () => {
    expect(buildArdManifest(live)).toMatchObject({
      entries: [{ displayName: SITE_NAME, identifier: 'urn:air:example.com:overview', type: 'text/plain', url: 'https://example.com/llms.txt' }],
      specVersion: '1.0',
    });
  });

  it('gives nothing on a stage that must not be indexed, and nothing without a valid site URL', () => {
    for (const options of [
      { appEnv: 'test', siteUrl: 'https://test.example.com' },
      { appEnv: 'production', siteUrl: '' },
      { appEnv: undefined, siteUrl: 'keine-url' },
    ]) {
      expect(buildLlmsTxt(options)).toBeNull();
      expect(buildArdManifest(options)).toBeNull();
    }
  });
});
