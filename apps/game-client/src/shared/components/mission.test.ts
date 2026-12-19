import { it, expect } from 'vitest';
import { circuit } from './mission';

it('maps every world to two playable decisions per challenge', () => {
  const slugs = ['python', 'javascript', 'java', 'typescript', 'rust', 'go'].flatMap((lang) =>
    ['sum-two-numbers', 'even-or-odd', 'largest-of-three'].map((key) => lang + '-' + key),
  );
  slugs.push('python-balanced-brackets', 'python-complete-fibonacci', 'python-merge-intervals');
  for (const slug of slugs) {
    const game = circuit(slug);
    expect(game?.rounds).toHaveLength(2);
    for (const [, answer, b, c] of game?.rounds ?? []) {
      expect([b, c]).not.toContain(answer);
      expect(answer).toBeTruthy();
    }
  }
  expect(circuit('custom')).toBeNull();
});
