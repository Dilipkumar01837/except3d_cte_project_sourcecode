import { describe, expect, it, vi } from 'vitest';

vi.mock('../shared/lib/prisma.js', () => ({
  prisma: { challenge: { findFirst: vi.fn().mockResolvedValue(null) } },
}));

import { prisma } from '../shared/lib/prisma.js';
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
      expect(prisma.challenge.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          select: expect.objectContaining({
            testCases: expect.objectContaining({ where: { isHidden: false }, take: 8 }),
          }),
        }),
      );
    },
  );
});
