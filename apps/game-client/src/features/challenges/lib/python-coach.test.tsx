import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MissionCircuit } from '../../../shared/components/MissionCircuit';
import { looksLikeJavaScript, sumStarter } from './python-coach';

describe('Python mission coach', () => {
  it('detects the pasted Node program below the starter comment', () => {
    const sample = "# Read two integers\nconst fs = require('fs');\nconsole.log(a+b)";
    expect(looksLikeJavaScript('PYTHON', sample)).toBe(true);
    expect(looksLikeJavaScript('JAVASCRIPT', sample)).toBe(false);
    expect(looksLikeJavaScript('PYTHON', 'const [a, b] = numbers')).toBe(true);
  });
  it('allows Python and quoted examples', () => {
    for (const text of [
      sumStarter,
      '# const a = 1',
      'print("const a = 1")',
      'a, b = map(int, input().split())\nprint(a+b)',
    ]) {
      expect(looksLikeJavaScript('PYTHON', text)).toBe(false);
    }
  });
  it('uses the current run for feedback even after an earlier success', () => {
    const html = renderToStaticMarkup(
      <MissionCircuit slug="python-sum-two-numbers" cleared results={[false]} />,
    );
    expect(html).toContain('Crossing paused');
    expect(html).not.toContain('complete');
    expect(
      renderToStaticMarkup(<MissionCircuit slug="python-sum-two-numbers" results={[true]} />),
    ).toContain('Examples passed');
  });
});
