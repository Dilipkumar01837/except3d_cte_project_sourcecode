export function readRunnerToken(env: NodeJS.ProcessEnv): string {
  const token = env['CODE_RUNNER_TOKEN'] ?? '';
  if (
    env['NODE_ENV'] === 'production' &&
    (Array.from(token.trim()).length < 32 || /^change-me/i.test(token.trim()))
  ) {
    throw new Error(
      '[SECURITY] Set CODE_RUNNER_TOKEN to a unique, non-default secret of at least 32 characters in production.',
    );
  }
  return token;
}
