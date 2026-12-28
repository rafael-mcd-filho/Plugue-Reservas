// @vitest-environment node
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppRequestListener } from '../../server';

const jsonResponse = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

describe('standalone server (SPA + sitemap + social preview)', () => {
  let tempDist: string;
  let server: Server;
  let baseUrl: string;

  beforeEach(async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://database.example.test');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'public-test-key');

    tempDist = mkdtempSync(join(tmpdir(), 'plug-guest-dist-'));
    mkdirSync(join(tempDist, 'assets'), { recursive: true });
    writeFileSync(join(tempDist, 'index.html'), '<!doctype html><html><body>SPA SHELL</body></html>');
    writeFileSync(join(tempDist, 'assets', 'app-123.js'), 'console.log("app");');
    writeFileSync(join(tempDist, 'robots.txt'), 'User-agent: *\nAllow: /\n');

    server = createServer(createAppRequestListener({ distDir: tempDist }));
    await new Promise<void>((resolvePromise) => server.listen(0, '127.0.0.1', () => resolvePromise()));
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    await new Promise<void>((resolvePromise) => server.close(() => resolvePromise()));
    rmSync(tempDist, { recursive: true, force: true });
  });

  it('serves SPA shell for root and client-side routes', async () => {
    const rootRes = await fetch(`${baseUrl}/`);
    expect(rootRes.status).toBe(200);
    expect(await rootRes.text()).toContain('SPA SHELL');

    const routeRes = await fetch(`${baseUrl}/beco-magico-recife/dashboard`, {
      headers: { 'User-Agent': 'Mozilla/5.0 Chrome/130.0' },
    });
    expect(routeRes.status).toBe(200);
    expect(await routeRes.text()).toContain('SPA SHELL');
  });

  it('serves hashed assets with immutable cache and returns 404 for missing assets', async () => {
    const assetRes = await fetch(`${baseUrl}/assets/app-123.js`);
    expect(assetRes.status).toBe(200);
    expect(assetRes.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(await assetRes.text()).toContain('console.log("app")');

    const missingRes = await fetch(`${baseUrl}/assets/does-not-exist.js`);
    expect(missingRes.status).toBe(404);
  });

  it('serves dynamic social preview HTML when User-Agent is WhatsApp on /:slug, but SPA for normal browsers', async () => {
    const upstreamFetch = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith('https://database.example.test/')) {
        return jsonResponse([
          {
            name: 'Beco Mágico Recife',
            description: 'Experiência temática.',
            logo_url: 'https://images.example.test/logo.png',
            address: 'Recife, PE',
            hero_media_urls: ['https://images.example.test/hero.jpg'],
            hero_media_type: 'image',
          },
        ]);
      }
      return globalThis.fetch(input);
    });

    const originalFetch = globalThis.fetch;
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).startsWith('https://database.example.test/')) {
        return upstreamFetch(input);
      }
      return originalFetch(input, init);
    });

    const botRes = await originalFetch(`${baseUrl}/beco-magico-recife`, {
      headers: {
        'User-Agent': 'WhatsApp/2.24.10 i',
        'X-Forwarded-Host': 'plugguest.com.br',
        'X-Forwarded-Proto': 'https',
      },
    });
    expect(botRes.status).toBe(200);
    const botHtml = await botRes.text();
    expect(botHtml).toContain('<title>Reservas | Beco Mágico Recife</title>');
    expect(botHtml).toContain('<meta property="og:image" content="https://images.example.test/hero.jpg" />');

    const humanRes = await originalFetch(`${baseUrl}/beco-magico-recife`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)' },
    });
    expect(humanRes.status).toBe(200);
    expect(await humanRes.text()).toContain('SPA SHELL');
  });

  it('serves /sitemap.xml using the shared sitemap handler', async () => {
    const originalFetch = globalThis.fetch;
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).startsWith('https://database.example.test/')) {
        return Promise.resolve(jsonResponse([{ slug: 'beco-magico-recife' }, { slug: 'space-pizza' }]));
      }
      return originalFetch(input, init);
    });

    const res = await originalFetch(`${baseUrl}/sitemap.xml`, {
      headers: { 'X-Forwarded-Host': 'plugguest.com.br', 'X-Forwarded-Proto': 'https' },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/xml');
    const xml = await res.text();
    expect(xml).toContain('<loc>https://plugguest.com.br/beco-magico-recife</loc>');
    expect(xml).toContain('<loc>https://plugguest.com.br/space-pizza</loc>');
  });
});
