/**
 * What the server compresses, and above all what it never does. HTML that belongs to a session or a personal link stays
 * uncompressed (BREACH: the size of a compressed page that mixes a secret with text from the request leaks the secret).
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import type { Server } from 'node:http';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';

import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { precompressAssets } from '../../../scripts/build.mjs';
import { compressPublicHtml, isPublicHtmlRequest, precompressedAssets } from '../../../src/server/compression';

const SCRIPT = `console.log('${'angular '.repeat(500)}');\n`;
const PAGE = `<!doctype html><html lang="de"><body>${'<p>Inhalt der Seite</p>'.repeat(200)}</body></html>`;

describe('isPublicHtmlRequest', () => {
  it('takes public pages without cookies', () => {
    expect(isPublicHtmlRequest('/', undefined)).toBe(true);
    expect(isPublicHtmlRequest('/produkte/42?page=2', '')).toBe(true);
    expect(isPublicHtmlRequest('/application', undefined)).toBe(true);
  });

  it('takes the cookies that hold nothing but a display setting', () => {
    expect(isPublicHtmlRequest('/', 'lt-color-mode=dark; sidebar_state=true')).toBe(true);
  });

  it('refuses every other cookie, so a session is out whatever its name or prefix', () => {
    for (const cookie of ['iam.session_token=x', '__Secure-shop.session_token=x', 'lt-auth-state=%7B%7D', 'lt-color-mode=dark; unknown=1', 'broken']) {
      expect(isPublicHtmlRequest('/', cookie), cookie).toBe(false);
    }
  });

  it('refuses the private areas, encoded and with doubled slashes too', () => {
    for (const url of ['/app', '/app/settings', '/auth/login', '/auth/reset-password?x=1', '/admin', '/%61uth/login', '//app', '/%E0%A4%A']) {
      expect(isPublicHtmlRequest(url, undefined), url).toBe(false);
    }
  });

  it('refuses a link that carries a token, code or key', () => {
    for (const url of [
      '/einladung?token=abc',
      '/x?inviteToken=abc',
      '/x?a=1&code=9',
      '/x?api_key=1',
      '/x?signature=1',
      '/x?PASSWORD=1',
      '/x?client%5Fsecret=1',
      '/x?a=1?token=2&otp=3',
    ]) {
      expect(isPublicHtmlRequest(url, undefined), url).toBe(false);
    }
  });
});

describe('the server', () => {
  let dir: string;
  let port: number;
  let server: Server;

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'ngbs-compression-'));
    mkdirSync(join(dir, 'media'));
    writeFileSync(join(dir, 'main-ABC.js'), SCRIPT);
    writeFileSync(join(dir, 'media', 'logo.svg'), `<svg>${'<g/>'.repeat(600)}</svg>`);
    writeFileSync(join(dir, 'tiny.js'), 'a();');
    writeFileSync(join(dir, 'photo.webp'), 'x'.repeat(5000));
    expect(precompressAssets(dir)).toBe(2);
    const app = express();
    app.use(precompressedAssets(dir));
    app.use(express.static(dir, { index: false, redirect: false }));
    app.use(compressPublicHtml());
    app.use((req, res) => {
      res.setHeader('vary', 'Cookie');
      if (req.path === '/daten') {
        res.json({ text: PAGE });
        return;
      }
      res.setHeader('content-type', 'text/html; charset=utf-8');
      res.status(req.path === '/weg' ? 404 : 200);
      // As Angular writes it: in chunks, without a length.
      res.write(PAGE.slice(0, 100));
      res.end(PAGE.slice(100));
    });
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    port = (server.address() as AddressInfo).port;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
    rmSync(dir, { force: true, recursive: true });
  });

  /** A raw request: `fetch` would decompress and hide what was sent. */
  function get(path: string, headers: Record<string, string> = {}, method = 'GET') {
    return new Promise<{ body: Buffer; headers: Record<string, string | string[] | undefined>; status: number }>((resolve, reject) => {
      request({ headers, host: '127.0.0.1', method, path, port }, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => resolve({ body: Buffer.concat(chunks), headers: res.headers, status: res.statusCode ?? 0 }));
      })
        .on('error', reject)
        .end();
    });
  }

  it('sends the brotli copy to a browser, with the type of the original', async () => {
    const res = await get('/main-ABC.js?v=1', { 'accept-encoding': 'gzip, deflate, br, zstd' });
    expect(res.headers['content-encoding']).toBe('br');
    expect(res.headers['content-type']).toMatch(/^text\/javascript/);
    expect(res.headers['vary']).toContain('Accept-Encoding');
    expect(brotliDecompressSync(res.body).toString()).toBe(SCRIPT);
  });

  it('sends gzip where brotli is refused, and the original to everybody else', async () => {
    const gzip = await get('/main-ABC.js', { 'accept-encoding': 'gzip, br;q=0' });
    expect(gzip.headers['content-encoding']).toBe('gzip');
    expect(gunzipSync(gzip.body).toString()).toBe(SCRIPT);
    for (const encoding of ['identity', 'br;q=0, gzip;q=0', '']) {
      const plain = await get('/main-ABC.js', { 'accept-encoding': encoding });
      expect(plain.headers['content-encoding'], encoding).toBeUndefined();
      expect(plain.headers['vary']).toContain('Accept-Encoding');
      expect(plain.body.toString()).toBe(SCRIPT);
    }
  });

  it('sends the original to a client without Accept-Encoding', async () => {
    const plain = await get('/main-ABC.js');
    expect(plain.headers['content-encoding']).toBeUndefined();
    expect(plain.body.toString()).toBe(SCRIPT);
  });

  it('answers 304 and HEAD for a compressed file like for any other', async () => {
    const first = await get('/media/logo.svg', { 'accept-encoding': 'br' });
    expect(first.headers['content-type']).toMatch(/^image\/svg\+xml/);
    const again = await get('/media/logo.svg', { 'accept-encoding': 'br', 'if-none-match': String(first.headers['etag']) });
    expect(again.status).toBe(304);
    const plain = await get('/media/logo.svg', { 'accept-encoding': 'identity' });
    expect(plain.headers['etag']).not.toBe(first.headers['etag']);
    const head = await get('/media/logo.svg', { 'accept-encoding': 'br' }, 'HEAD');
    expect(head.headers['content-encoding']).toBe('br');
    expect(head.body).toHaveLength(0);
  });

  it('leaves images and tiny files as they are', async () => {
    for (const path of ['/photo.webp', '/tiny.js']) {
      const res = await get(path, { 'accept-encoding': 'br' });
      expect(res.status, path).toBe(200);
      expect(res.headers['content-encoding'], path).toBeUndefined();
    }
  });

  it('compresses a public page, keeps its status and both Vary entries', async () => {
    for (const [path, status] of [
      ['/', 200],
      ['/weg', 404],
    ] as const) {
      const res = await get(path, { 'accept-encoding': 'gzip, deflate, br' });
      expect(res.status).toBe(status);
      expect(res.headers['content-encoding']).toBe('br');
      expect(String(res.headers['vary'])).toMatch(/Cookie/);
      expect(String(res.headers['vary'])).toMatch(/Accept-Encoding/);
      expect(brotliDecompressSync(res.body).toString()).toBe(PAGE);
    }
  });

  it('never compresses a page with a session, in a private area or behind a personal link', async () => {
    for (const [path, headers] of [
      ['/', { cookie: 'iam.session_token=x' }],
      ['/auth/login', {}],
      ['/app', {}],
      ['/einladung?token=abc', {}],
    ] as const) {
      const res = await get(path, { 'accept-encoding': 'br, gzip', ...headers });
      expect(res.headers['content-encoding'], path).toBeUndefined();
      expect(res.body.toString()).toBe(PAGE);
    }
  });

  it('leaves everything but HTML alone', async () => {
    expect((await get('/daten', { 'accept-encoding': 'br' })).headers['content-encoding']).toBeUndefined();
  });
});

describe('src/server.ts', () => {
  const source = readFileSync(join(import.meta.dirname, '../../../src/server.ts'), 'utf8');

  it('compresses HTML after the API proxy and before Angular, so no API answer passes through it', () => {
    const order = ['app.use(ltApiProxy())', 'app.use(precompressedAssets(', 'express.static(', 'app.use(compressPublicHtml())', 'ltAngularRequestHandler(angularApp'].map((part) =>
      source.indexOf(part),
    );
    expect(order.every((index) => index > 0)).toBe(true);
    expect(order).toEqual(order.toSorted((a, b) => a - b));
  });
});
