// Inverse of the execution worker's floor(sqrt(xp / 100)) + 1.
export function levelProgress(level: number, xp: number) {
  const start = (level - 1) ** 2 * 100;
  const target = level ** 2 * 100;
  const percent = Math.max(0, Math.min(100, Math.floor(((xp - start) * 100) / (target - start))));
  return { target, remaining: Math.max(0, target - xp), percent };
}
