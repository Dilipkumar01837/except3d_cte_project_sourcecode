import { redis } from '../../shared/lib/redis.js';
import type { JudgeExecutionInput, JudgeExecutionResult } from './judge-execution.js';

// Version indices from https://www.jdoodle.com/docs/api/languages
const runtimes = new Map([
  ['JAVA', ['java', '4']],
  ['JAVASCRIPT', ['nodejs', '5']],
  ['TYPESCRIPT', ['typescript', '1']],
  ['CPP', ['cpp17', '2']],
  ['GO', ['go', '5']],
  ['RUST', ['rust', '5']],
]);

function settings() {
  const clientId = process.env['JDOODLE_CLIENT_ID']?.trim();
  const clientSecret = process.env['JDOODLE_CLIENT_SECRET']?.trim();
  const limit = Number(process.env['JDOODLE_DAILY_LIMIT']);
  if (!clientId || !clientSecret || !Number.isSafeInteger(limit) || limit < 1) return null;
  return { clientId, clientSecret, limit };
}

type Config = NonNullable<ReturnType<typeof settings>>;
async function post(
  config: Config,
  path: 'credit-spent' | 'execute',
  payload = {},
  timeout = 3000,
) {
  const response = await fetch('https://api.jdoodle.com/v1/' + path, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(timeout),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      clientId: config.clientId,
      clientSecret: config.clientSecret,
      ...payload,
    }),
  });
  if (!response.ok) throw new Error('Grading unavailable');
  return (await response.json()) as Record<string, unknown>;
}

// The provider resets at 23:55 UTC. Reserve before dispatch so concurrent workers
// cannot overspend. Never refund uncertain requests, even after a timeout.
const reserve = `
local used = math.max(tonumber(redis.call('GET',KEYS[1]) or '0'),tonumber(ARGV[1]))
local total = used + tonumber(ARGV[2])
if total > tonumber(ARGV[3]) then return 0 end
redis.call('SET',KEYS[1],total,'EX',172800)
return 1`;

async function budget(config: Config, count: number) {
  const day = Math.floor((Date.now() + 300000) / 86400000);
  const { used } = await post(config, 'credit-spent');
  if (typeof used !== 'number' || !Number.isSafeInteger(used) || used < 0) return false;
  const key = 'grading:jdoodle:' + String(day);
  if (!count) return Math.max(used, Number(await redis.get(key))) < config.limit;
  return (await redis.eval(reserve, 1, key, used, count, config.limit)) === 1;
}

let probe: { until: number; result: Promise<boolean> } | undefined;
export async function hostedLanguages(fresh: boolean) {
  const config = settings();
  if (!config) return [];
  if (fresh || !probe || probe.until <= Date.now()) {
    probe = { until: Date.now() + 30000, result: budget(config, 0).catch(() => false) };
  }
  return (await probe.result) ? Array.from(runtimes.keys()) : [];
}

const normalize = (text: string) =>
  text
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+$/gm, '')
    .trimEnd();

export async function gradeHosted(
  input: JudgeExecutionInput,
): Promise<JudgeExecutionResult | null> {
  const runtime = runtimes.get(input.language);
  const config = settings();
  if (!runtime || !config || !input.testCases.length) return null;
  try {
    if (!(await budget(config, input.testCases.length))) return null;
    const result: JudgeExecutionResult = { status: 'ACCEPTED', results: [] };
    const deadline = Date.now() + 30000 + input.timeLimitMs * input.testCases.length;
    for (const test of input.testCases) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) return null;
      const data = await post(
        config,
        'execute',
        {
          language: runtime[0],
          versionIndex: runtime[1],
          script: input.sourceCode,
          stdin: test.input,
        },
        Math.min(remaining, 20000),
      );
      if (
        data.statusCode !== 200 ||
        data.error ||
        typeof data.output !== 'string' ||
        Buffer.byteLength(data.output) > 64000
      )
        return null;
      // HTTP 200 is not a verdict. Require execution metrics and compare locally.
      const cpu = data.cpuTime;
      if (
        (typeof cpu !== 'string' && typeof cpu !== 'number') ||
        !String(cpu).trim() ||
        !Number.isFinite(Number(cpu)) ||
        Number(cpu) < 0
      )
        return null;
      const ms = Math.round(Number(cpu) * 1000);
      if (ms > input.timeLimitMs) return { ...result, status: 'TIME_LIMIT_EXCEEDED' };
      const passed = normalize(data.output) === normalize(test.expectedOutput);
      result.results.push({
        testCaseId: test.id,
        passed,
        output: data.output,
        executionTimeMs: ms,
      });
      result.executionTimeMs = Math.max(result.executionTimeMs ?? 0, ms);
      if (!passed) result.status = 'WRONG_ANSWER';
    }
    return result;
  } catch {
    return null;
  } finally {
    probe = undefined;
  }
}
