import { describe, expect, it, vi } from 'vitest';

const { findFirst } = vi.hoisted(() => ({ findFirst: vi.fn().mockResolvedValue(null) }));
vi.mock('../shared/lib/prisma.js', () => ({
  prisma: { challenge: { findFirst } },
}));

import { getAiHint } from '../modules/challenges/challenge.controller.js';
import { requestHint } from '../modules/hints/hints.controller.js';
import type { Request, Response } from 'express';

describe('adaptive hint data boundary', () => {
  it.each([requestHint, getAiHint])(
    'only queries bounded public examples for the hint context',
    async (handler) => {
      const req = {
        user: { sub: 'player' },
        params: { slug: 'challenge' },
        body: { challengeId: 'challenge', language: 'PYTHON', sourceCode: 'print(1)' },
      } as unknown as Request;
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as Response;
      await handler(req, res);
      expect(findFirst.mock.calls.at(-1)?.[0]).toMatchObject({
        select: { testCases: { where: { isHidden: false }, take: 8 } },
      });
    },
  );
});
