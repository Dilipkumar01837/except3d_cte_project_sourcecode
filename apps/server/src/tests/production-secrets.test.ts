import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('dotenv', () => ({ config: vi.fn() }));
const keys = ['JWT_SECRET', 'REFRESH_TOKEN_SECRET', 'CODE_RUNNER_TOKEN'];

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('NODE_ENV', 'production');
  keys.forEach((key, index) => vi.stubEnv(key, String(index).repeat(32)));
});

afterEach(() => vi.unstubAllEnvs());

it.each(keys)('blocks missing, short and placeholder %s at startup', async (key) => {
  for (const value of [
    undefined,
    '',
    'x'.repeat(31),
    ' '.repeat(32),
    'change-me-to-another-long-random-secret-in-production',
  ]) {
    vi.resetModules();
    vi.stubEnv(key, value);
    await expect(import('../config/env.js')).rejects.toThrow(key);
  }
});

it('allows distinct 32-character secrets', async () => {
  await expect(import('../config/env.js')).resolves.toHaveProperty('env');
});
