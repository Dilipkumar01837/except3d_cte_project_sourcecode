import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import request from 'supertest';
import { createApp } from '../app/create-app.js';

describe('production HTML routing', () => {
  const frontend = (name: string) =>
    fileURLToPath(new URL('../../../' + name + '/', import.meta.url));
  let app: ReturnType<typeof createApp>;
  beforeAll(() => {
    vi.stubEnv('GAME_STATIC_DIR', frontend('game-client'));
    vi.stubEnv('ADMIN_STATIC_DIR', frontend('admin-dashboard'));
    app = createApp();
  });
  afterAll(() => vi.unstubAllEnvs());

  it('serves readable landing content and crawler metadata without JavaScript', async () => {
    const home = await request(app).get('/').expect(200);
    for (const fragment of [
      '<h1>Code to Escape</h1>',
      '<noscript>',
      'How it works',
      'Largest of Three Numbers',
      'rel="canonical"',
      'og:title',
      'twitter:card',
    ]) {
      expect(home.text).toContain(fragment);
    }
    expect(readFileSync(frontend('game-client') + 'public/robots.txt', 'utf8')).toContain(
      '/sitemap.xml',
    );
    expect(readFileSync(frontend('game-client') + 'public/sitemap.xml', 'utf8')).toContain(
      '<loc>https://codetoescape.in/</loc>',
    );
  });

  it.each([
    ['/', 'Code to Escape'],
    ['/login', 'Sign in'],
    ['/register', 'Create an account'],
    ['/forgot-password', 'Recover your account'],
    ['/explore', 'Explore missions'],
    ['/about', 'About'],
    ['/contact', 'Contact'],
    ['/privacy', 'Privacy'],
    ['/terms', 'Terms'],
  ])('serves the public page %s to people and crawlers', async (path, heading) => {
    const response = await request(app).get(path).expect(200);
    if (['/', '/login', '/register'].includes(path))
      expect(response.text).toContain('Solve coding challenges in 3D escape rooms');
    expect(response.text).toContain('<h1>' + heading + '</h1>');
    expect(response.text).toContain('rel="canonical" href="https://codetoescape.in' + path + '"');
    expect(response.text).toContain(
      'property="og:url" content="https://codetoescape.in' + path + '"',
    );
    expect(response.text).toContain('summary_large_image');
    expect(response.text).toContain('property="og:image"');
    expect(response.text).toContain('name="twitter:image"');
    expect(response.headers['x-robots-tag']).toBeUndefined();
    expect(response.text).not.toMatch(/<meta\b[^>]*\bnoindex\b/i);
    expect(readFileSync(frontend('game-client') + 'public/sitemap.xml', 'utf8')).toContain(
      '<loc>https://codetoescape.in' + path + '</loc>',
    );
    const image = readFileSync(frontend('game-client') + 'public/social-preview.jpg');
    expect(image.readUInt16BE(0)).toBe(0xffd8);
    if (path !== '/')
      expect(response.text).toContain('<title>' + heading + ' — Code to Escape</title>');
  });

  it('keeps the crawler policy and sitemap aligned with public routes', () => {
    const root = frontend('game-client') + 'public/';
    const robots = readFileSync(root + 'robots.txt', 'utf8').split(/\r?\n/);
    expect(robots).toContain('Allow: /');
    const blocked = robots
      .filter((line) => line.startsWith('Disallow: '))
      .map((line) => line.slice(10));
    const sitemap = readFileSync(root + 'sitemap.xml', 'utf8');
    const urls = Array.from(sitemap.matchAll(/<loc>(.*?)<\/loc>/g), (match) => match[1]);
    const paths = [
      '/',
      '/login',
      '/register',
      '/about',
      '/contact',
      '/privacy',
      '/terms',
      '/explore',
      '/forgot-password',
    ];
    expect(urls.sort()).toEqual(paths.map((path) => 'https://codetoescape.in' + path).sort());
    for (const path of paths) {
      expect(blocked.some((rule) => path.startsWith(rule))).toBe(false);
    }
    for (const path of [
      '/api/',
      '/admin',
      '/dashboard',
      '/profile',
      '/settings',
      '/challenges',
      '/worlds',
      '/leaderboard',
      '/duels',
      '/assessments',
      '/friends',
      '/me$',
    ]) {
      expect(blocked).toContain(path);
    }
  });

  it.each(['/dashboard', '/worlds', '/challenges/example', '/admin/', '/admin/login'])(
    'keeps private page %s out of search results',
    async (path) => {
      await request(app).get(path).expect(200).expect('X-Robots-Tag', 'noindex');
    },
  );

  it('serves both route trees on refresh and returns HTML 404s for unknown pages', async () => {
    for (const [name, router, prefix] of [
      ['game-client', 'AppRouter', ''],
      ['admin-dashboard', 'AdminRouter', '/admin'],
    ] as const) {
      const source = readFileSync(frontend(name) + 'src/app/router/' + router + '.tsx', 'utf8');
      for (const match of source.matchAll(/path="([^"]+)"/g)) {
        const path = match[1];
        if (!path || path === '*') continue;
        await request(app)
          .get(prefix + path.replace(/:\w+/g, 'sample'))
          .set('Accept', 'text/html')
          .expect(200);
      }
      const result = await request(app)
        .get(prefix + '/missing-page')
        .set('Accept', 'text/html')
        .expect(404);
      expect(result.text).toContain('id="root"');
      expect(result.text).not.toContain('<h1>Code to Escape</h1>');
    }
    await request(app).get('/api/v1/no-such-api').expect(404);
  });
});
