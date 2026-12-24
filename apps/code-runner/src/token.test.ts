import { expect, it } from 'vitest';
import { readRunnerToken } from './token.js';

it.each([
  undefined,
  '',
  'x'.repeat(31),
  ' '.repeat(32),
  'code-to-escape-dev-runner-token',
  'change-me-to-a-long-random-secret-in-production',
])('rejects unsafe production runner tokens (%#)', (token) => {
  expect(() => readRunnerToken({ NODE_ENV: 'production', CODE_RUNNER_TOKEN: token })).toThrow(
    'CODE_RUNNER_TOKEN',
  );
});

it('accepts 32 characters and preserves local defaults', () => {
  const token = 'x'.repeat(32);
  expect(readRunnerToken({ NODE_ENV: 'production', CODE_RUNNER_TOKEN: token })).toBe(token);
  expect(readRunnerToken({})).toBe('');
});
