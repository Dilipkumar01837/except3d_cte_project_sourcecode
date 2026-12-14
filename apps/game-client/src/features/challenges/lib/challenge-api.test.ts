import { expect, it, vi } from 'vitest';
import { challengeApi } from './challenge-api';
import { apiClient } from '@/shared/lib/api-client';

it('preserves the complete AI hint response used by the hint panel', async () => {
  const hint = {
    hint: 'Compare the values before choosing the largest.',
    hintId: 'hint-1',
    hintType: 'CONCEPTUAL',
    personalized: false,
    helpful: null,
    resolvedAfter: false,
    quota: { remaining: 19, used: 1, limit: 20, resetAt: '2026-12-14T00:00:00Z' },
  };
  const post = vi
    .spyOn(apiClient, 'post')
    .mockResolvedValue({ data: { success: true, data: hint } });
  try {
    const result = await challengeApi.aiHint('python-fill-largest', 'PYTHON', 'print(1)');
    expect(result).toEqual(hint);
    expect(result.hintType.toLowerCase()).toBe('conceptual');
    expect(result.quota.remaining).toBe(19);
  } finally {
    post.mockRestore();
  }
});
