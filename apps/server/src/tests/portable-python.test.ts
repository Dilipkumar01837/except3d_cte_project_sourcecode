import { describe, expect, it } from 'vitest';
import { executePython } from '../modules/challenges/python-wasm.js';
import { validateJudgeResult } from '../modules/challenges/judge-execution.js';
const testCases = [
  { id: 'a', input: '3 4', expectedOutput: '5' },
  { id: 'b', input: '5 12', expectedOutput: '13' },
];
const run = (sourceCode: string, timeLimitMs = 2000) =>
  executePython({ language: 'PYTHON', memoryLimitMb: 64, timeLimitMs, sourceCode, testCases });
describe('built-in Python grader', () => {
  it('grades every case independently with stdin and imports', async () => {
    const result = await run(
      'import math\na,b=map(int,input().split())\nprint(int(math.sqrt(a*a+b*b)))',
    );
    expect(result.status).toBe('ACCEPTED');
    expect(result.results).toHaveLength(2);
    expect((await run('print(5)')).status).toBe('WRONG_ANSWER');
  }, 30000);
  it('bounds work and output and reports Python errors', async () => {
    expect((await run('while True: pass', 100)).status).toBe('TIME_LIMIT_EXCEEDED');
    expect((await run("print('x'*70000)")).status).toBe('RUNTIME_ERROR');
    expect((await run('import missing_fixture_module')).status).toBe('RUNTIME_ERROR');
  }, 30000);
  it('requires every configured case to pass for an accepted verdict', () => {
    const ids = new Set(['a', 'b']);
    expect(
      validateJudgeResult(
        { status: 'ACCEPTED', results: [{ testCaseId: 'a', passed: true }] },
        ids,
      ),
    ).toBeNull();
    expect(
      validateJudgeResult(
        {
          status: 'ACCEPTED',
          results: [
            { testCaseId: 'a', passed: true },
            { testCaseId: 'b', passed: false },
          ],
        },
        ids,
      ),
    ).toBeNull();
  });
});
