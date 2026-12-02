import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import type { JudgeExecutionInput, JudgeExecutionResult } from './judge-execution.js';

const script = fileURLToPath(new URL('../../../scripts/python-wasm.mjs', import.meta.url));
type Outcome = {
  status: 'EXECUTED' | 'RUNTIME_ERROR' | 'TIME_LIMIT_EXCEEDED';
  output: string;
  executionTimeMs: number;
};
let active = false;

export function portablePythonEnabled(): boolean {
  return (process.env['PYTHON_WASM_GRADER'] ?? process.env['RENDER']) === 'true';
}

export async function executePython(input: JudgeExecutionInput): Promise<JudgeExecutionResult> {
  if (!input.testCases.length || input.testCases.length > 100)
    throw new Error('Invalid number of Python test cases.');
  if (active) throw new Error('Python grader is busy. Try again shortly.');
  active = true;
  try {
    const job = {
      sourceCode: input.sourceCode,
      inputs: input.testCases.map((t) => t.input),
      timeLimitMs: input.timeLimitMs,
      memoryLimitMb: input.memoryLimitMb,
    };
    const outcomes = await new Promise<Outcome[]>((resolve, reject) => {
      const proc = execFile(
        process.execPath,
        ['--max-old-space-size=64', script],
        {
          env: {},
          windowsHide: true,
          killSignal: 'SIGKILL',
          timeout: Math.min(
            90000,
            5000 + (Math.min(input.timeLimitMs, 5000) + 3000) * job.inputs.length,
          ),
          maxBuffer: Math.min(16 * 1024 * 1024, 1024 + job.inputs.length * 390000),
        },
        (err, stdout) => {
          if (err) {
            reject(new Error('Python grader could not finish the job.'));
            return;
          }
          try {
            resolve(JSON.parse(stdout) as Outcome[]);
          } catch {
            reject(new Error('Invalid Python grader response.'));
          }
        },
      );
      proc.stdin?.on('error', () => undefined);
      proc.stdin?.end(JSON.stringify(job));
    });
    const result: JudgeExecutionResult = { status: 'ACCEPTED', executionTimeMs: 0, results: [] };
    const normalize = (s: string) =>
      s
        .replace(/\r\n?/g, '\n')
        .replace(/[ \t]+$/gm, '')
        .trimEnd();
    for (const [i, outcome] of outcomes.entries()) {
      const test = input.testCases[i];
      if (!test) throw new Error('Invalid Python grader response.');
      const passed =
        outcome.status === 'EXECUTED' &&
        normalize(outcome.output) === normalize(test.expectedOutput);
      result.results.push({
        testCaseId: test.id,
        passed,
        output: outcome.output,
        executionTimeMs: outcome.executionTimeMs,
      });
      result.executionTimeMs = Math.max(result.executionTimeMs ?? 0, outcome.executionTimeMs);
      if (outcome.status !== 'EXECUTED')
        return { ...result, status: outcome.status, runtimeOutput: outcome.output };
      if (!passed) result.status = 'WRONG_ANSWER';
    }
    if (outcomes.length !== input.testCases.length)
      throw new Error('Incomplete Python grader response.');
    return result;
  } finally {
    active = false;
  }
}
