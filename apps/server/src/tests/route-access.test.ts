import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app/create-app.js';

const app = createApp();
it('reports only a valid deployed commit on the health endpoint', async () => {
  try {
    const revision = 'a'.repeat(40);
    vi.stubEnv('RENDER_GIT_COMMIT', revision);
    await request(app).get('/api/v1/health').expect(200).expect('X-Release-Commit', revision);
    vi.stubEnv('RENDER_GIT_COMMIT', 'invalid');
    const res = await request(app).get('/api/v1/health').expect(200);
    expect(res.headers['x-release-commit']).toBeUndefined();
  } finally {
    vi.unstubAllEnvs();
  }
});

const source = (file: string) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const mounts = new Map<string, string>();
for (const [, path, router] of source('app/create-app.ts').matchAll(
  /app\.use\(.\$\{API_BASE_PATH\}([^\x60]+)\x60, (\w+Router)\)/g,
)) {
  if (router && path) mounts.set(router, path);
}
const modules = new URL('../modules/', import.meta.url);
const protectedRoutes: Array<[string, string]> = [];
const methods = ['get', 'post', 'put', 'patch', 'delete'] as const;
for (const dir of readdirSync(modules, { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  for (const file of readdirSync(new URL(dir.name + '/', modules)).filter((f) =>
    f.endsWith('.routes.ts'),
  )) {
    const routes = source('modules/' + dir.name + '/' + file);
    for (const match of routes.matchAll(
      /(\w+Router)\.(get|post|put|patch|delete)\(\s*'([^']+)'/g,
    )) {
      const [, router, method, path] = match;
      if (!router || !method || !path) continue;
      const base = mounts.get(router);
      if (!base) throw new Error('Missing API mount for ' + router);
      if (
        base === '/health' ||
        (base === '/auth' && !['/me', '/profile', '/account'].includes(path)) ||
        (base === '/challenges' && method === 'get' && ['/', '/:slug', '/languages'].includes(path))
      )
        continue;
      protectedRoutes.push([method, '/api/v1' + base + path.replace(/:\w+/g, '1')]);
    }
  }
}

describe('anonymous requests to protected API routes', () => {
  it('discovers the mounted modules', () => {
    expect(mounts.size).toBeGreaterThanOrEqual(15);
    expect(protectedRoutes.length).toBeGreaterThan(100);
  });
  it.each(protectedRoutes)('%s %s requires sign-in', async (method, path) => {
    const verb = methods.find((m) => m === method);
    if (!verb) throw new Error('Unexpected HTTP method');
    await request(app)[verb](path).expect(401);
  });
});

describe('readiness with optional Docker', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
  it.each([
    ['true', 200],
    ['false', 503],
  ] as const)('respects the portable Python setting %s', async (enabled, status) => {
    vi.stubEnv('PYTHON_WASM_GRADER', enabled);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const res = await request(app).get('/api/v1/health/readiness').expect(status);
    expect(res.body).toMatchObject({
      checks: {
        database: { status: 'ok' },
        redis: { status: 'ok' },
        codeRunner: { status: 'degraded' },
      },
    });
  });
});
