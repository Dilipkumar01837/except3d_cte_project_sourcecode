import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('uses the configured app URL for welcome links and the default sender', () => {
  const source = readFileSync(new URL('../shared/lib/email.ts', import.meta.url), 'utf8');
  expect(source).not.toContain('code-to-escape.app');
  expect(source).toContain('new URL(env.appUrl).hostname');
  expect(source).toContain('href="${env.appUrl}"');
});
