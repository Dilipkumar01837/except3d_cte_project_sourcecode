import { afterEach, expect, it, vi } from 'vitest';
import { ProgrammingLanguage } from '@prisma/client';
import request from 'supertest';
import { createApp } from '../app/create-app.js';
import { getGradableLanguages, resetProbe } from '../modules/challenges/languages.js';
afterEach(() => {
  resetProbe();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});
it('shares a probe for 30 seconds and recovers all languages', async () => {
  vi.useFakeTimers();
  vi.stubEnv('PYTHON_WASM_GRADER', 'true');
  const probe = vi.fn().mockRejectedValueOnce(new Error('private')).mockResolvedValue({ ok: true });
  vi.stubGlobal('fetch', probe);
  expect((await getGradableLanguages()).available).toEqual(['PYTHON']);
  await vi.advanceTimersByTimeAsync(29999);
  await getGradableLanguages();
  expect(probe).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  expect((await getGradableLanguages()).available).toEqual(Object.values(ProgrammingLanguage));
});
it('bounds even a stalled probe', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', () => new Promise(() => {}));
  const result = getGradableLanguages();
  await vi.advanceTimersByTimeAsync(2000);
  expect((await result).available).not.toContain('JAVA');
});
it('publishes only safe language status to guests with rate limits', async () => {
  vi.stubEnv('PYTHON_WASM_GRADER', 'true');
  vi.stubGlobal(
    'fetch',
    vi.fn().mockRejectedValue(new Error('https://internal.invalid private-token')),
  );
  const r = await request(createApp()).get('/api/v1/challenges/languages').expect(200);
  expect(r.headers['ratelimit-limit']).toBeDefined();
  expect(r.body).toMatchObject({ data: { available: ['PYTHON'] } });
  expect(r.text).not.toMatch(/internal|token|https|testCases/);
});
