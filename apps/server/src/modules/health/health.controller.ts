import { getGradableLanguages } from '../challenges/languages.js';
import type { Request, Response } from 'express';
import type { HealthStatus } from '@code-to-escape/types';
import { prisma } from '../../shared/lib/prisma.js';
import { redis } from '../../shared/lib/redis.js';
import { portablePythonEnabled } from '../challenges/python-wasm.js';
import { env } from '../../config/index.js';

export function getHealth(_req: Request, res: Response): void {
  const data: HealthStatus = { status: 'ok' };
  const revision = process.env['RENDER_GIT_COMMIT'];
  if (revision && /^[a-f0-9]{40}$/i.test(revision)) {
    res.set('X-Release-Commit', revision);
  }
  res.status(200).json(data);
}

export async function getReadiness(_req: Request, res: Response): Promise<void> {
  const checks: Record<string, { status: 'ok' | 'degraded'; message?: string }> = {};

  // PostgreSQL
  try {
    await prisma.$queryRaw`SELECT 1`;
    checks['database'] = { status: 'ok' };
  } catch {
    checks['database'] = { status: 'degraded', message: 'PostgreSQL unreachable' };
  }

  // Redis
  try {
    await redis.ping();
    checks['redis'] = { status: 'ok' };
  } catch {
    checks['redis'] = { status: 'degraded', message: 'Redis unreachable' };
  }

  const languages = await getGradableLanguages();
  checks['codeRunner'] = languages.unavailable.length
    ? {
        status: 'degraded',
        message:
          languages.unavailable.map((item) => item.reason).join(' ') +
          (portablePythonEnabled() ? ' Python uses the built-in WebAssembly grader.' : ''),
      }
    : { status: 'ok' };
  const allOk = Object.entries(checks).every(
    ([service, check]) =>
      check.status === 'ok' || (service === 'codeRunner' && portablePythonEnabled()),
  );

  res.status(allOk ? 200 : 503).json({
    status: allOk ? 'ready' : 'degraded',
    checks,
    languages,
    meta: { timestamp: new Date().toISOString(), env: env.nodeEnv },
  });
}
