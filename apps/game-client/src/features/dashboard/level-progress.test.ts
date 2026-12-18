import { expect, it } from 'vitest';
import { levelProgress } from './level-progress';

it('reports progress within the current XP band', () => {
  expect(levelProgress(1, 99).percent).toBe(99);
  expect(levelProgress(2, 100).percent).toBe(0);
  expect(levelProgress(2, 250)).toEqual({ target: 400, remaining: 150, percent: 50 });
  expect(levelProgress(3, 899).percent).toBe(99);
});
