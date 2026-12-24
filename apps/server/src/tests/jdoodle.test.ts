import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { gradeHosted, hostedLanguages } from '../modules/challenges/jdoodle.js';
import { executeWithRunner } from '../modules/challenges/judge-execution.js';
const mocks = vi.hoisted(() => ({ get: vi.fn(), eval: vi.fn() }));
vi.mock('../shared/lib/redis.js', () => ({ redis: mocks }));
const request = vi.fn();
const input = {
  language: 'JAVA',
  sourceCode: 'program',
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  testCases: [{ id: 'private-id', input: '1', expectedOutput: '42' }],
};
beforeEach(() => {
  vi.stubEnv('JDOODLE_CLIENT_ID', 'test-id');
  vi.stubEnv('JDOODLE_CLIENT_SECRET', 'test-secret');
  vi.stubEnv('JDOODLE_DAILY_LIMIT', '10');
  vi.stubGlobal('fetch', request);
  mocks.get.mockResolvedValue('1');
  mocks.eval.mockResolvedValue(1);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});
it('is off without credentials and never sends Python', async () => {
  expect(await gradeHosted({ ...input, language: 'PYTHON' })).toBeNull();
  vi.stubEnv('JDOODLE_CLIENT_SECRET', '');
  expect(await hostedLanguages(true)).toEqual([]);
  expect(await gradeHosted(input)).toBeNull();
  expect(request).not.toHaveBeenCalled();
});
it('uses only the six hosted runtimes when credits remain', async () => {
  request
    .mockResolvedValueOnce(Response.json({ used: 2 }))
    .mockResolvedValueOnce(Response.json({ used: 10 }));
  expect(await hostedLanguages(true)).toEqual([
    'JAVA',
    'JAVASCRIPT',
    'TYPESCRIPT',
    'CPP',
    'GO',
    'RUST',
  ]);
  expect(await hostedLanguages(true)).toEqual([]);
});
it('reserves every case before sending code', async () => {
  mocks.eval.mockResolvedValue(0);
  request.mockResolvedValueOnce(Response.json({ used: 9 }));
  expect(
    await gradeHosted({ ...input, testCases: [...input.testCases, ...input.testCases] }),
  ).toBeNull();
  expect(request).toHaveBeenCalledTimes(1);
  expect(mocks.eval).toHaveBeenCalledWith(expect.any(String), 1, expect.any(String), 9, 2, 10);
});
it.each([
  ['42\r\n', 'ACCEPTED'],
  ['41', 'WRONG_ANSWER'],
])('compares %s locally on runner outage', async (output, status) => {
  request
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(Response.json({ used: 1 }))
    .mockResolvedValueOnce(Response.json({ output, statusCode: 200, cpuTime: '0.01' }));
  const result = await executeWithRunner(input);
  expect(result.status).toBe(status);
  expect(result.results[0]?.passed).toBe(status === 'ACCEPTED');
  const options = request.mock.calls[2]?.[1] as { body: string };
  expect(JSON.parse(options.body)).toEqual({
    clientId: 'test-id',
    clientSecret: 'test-secret',
    script: 'program',
    stdin: '1',
    language: 'java',
    versionIndex: '4',
  });
});
it('fails closed on an incomplete provider response', async () => {
  request
    .mockResolvedValueOnce(Response.json({ used: 1 }))
    .mockResolvedValueOnce(Response.json({ statusCode: 200, output: '42' }));
  expect(await gradeHosted(input)).toBeNull();
});
