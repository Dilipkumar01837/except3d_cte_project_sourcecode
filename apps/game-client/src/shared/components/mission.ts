const terrain: Record<string, string> = {
  python: 'Firefly bridge',
  java: 'Lake ferry',
  javascript: 'Canopy lift',
  typescript: 'Ice crossing',
  rust: 'Forge rail',
  go: 'Orbital shuttle',
};
type Stage = [string, string, string, string, string];
const stages: Record<string, Stage[]> = {
  'sum-two-numbers': [
    ['5 + 7', '12', '57', '2', 'Combine both batteries. Count seven steps forward from five.'],
    [
      '8 + (-3)',
      '5',
      '11',
      '-5',
      'A negative charge removes energy. Move three steps back from eight.',
    ],
  ],
  'even-or-odd': [
    ['7 sparks', 'Odd', 'Even', '', 'Pair the sparks. A single leftover means odd.'],
    [
      '0 sparks',
      'Even',
      'Odd',
      '',
      'Zero leaves no unpaired sparks. Check the remainder after dividing by two.',
    ],
  ],
  'largest-of-three': [
    [
      '4   9   6',
      '9',
      '4',
      '6',
      'Keep the strongest signal seen so far. Compare it to the last signal too.',
    ],
    [
      '-8   -2   -5',
      '-2',
      '-8',
      '-5',
      'On a number line the rightmost signal wins. Start with the first reading, even when negative.',
    ],
  ],
  'balanced-brackets': [
    [
      '{ [ ( ) ]  ?',
      '}',
      ']',
      ')',
      'Close the latest unmatched opener. The square and round pairs are already closed.',
    ],
    [
      '( [ ) ]',
      'Broken',
      'Balanced',
      '',
      'A closing bracket must match the most recent open bracket. Here the square one is still open.',
    ],
  ],
  'complete-fibonacci': [
    [
      '0   1   1   2   3   ?',
      '5',
      '4',
      '6',
      'The next gear turns by the sum of the previous two turns.',
    ],
    [
      '3   5   8   13   ?',
      '21',
      '18',
      '26',
      'Slide the pair one place each time. Keep only the previous two readings.',
    ],
  ],
  'merge-intervals': [
    [
      '[1,4] + [3,7]',
      '[1,7]',
      '[3,4]',
      '[1,4]',
      'Overlapping tracks form one span. Keep the earliest start and furthest end.',
    ],
    [
      '[1,8] + [3,5]',
      '[1,8]',
      '[1,5]',
      '[3,8]',
      'The second track fits entirely inside the first. Never shorten a merged track.',
    ],
  ],
};
const task: Record<string, string> = {
  'sum-two-numbers': 'Set the motor to the combined charge.',
  'even-or-odd': 'Route paired sparks to Even and a leftover to Odd.',
  'largest-of-three': 'Steer toward the strongest signal.',
  'balanced-brackets': 'Repair the nested gear sequence.',
  'complete-fibonacci': 'Predict the next gear rotation.',
  'merge-intervals': 'Join overlapping rail segments.',
};
export function circuit(slug: string) {
  const [lang, ...rest] = slug.split('-');
  const key = rest.join('-');
  const rounds = stages[key];
  if (!rounds) return null;
  return {
    name: ['balanced-brackets', 'complete-fibonacci', 'merge-intervals'].includes(key)
      ? 'Clockwork express'
      : (terrain[lang ?? ''] ?? 'Relay'),
    task: task[key],
    rounds,
  };
}
