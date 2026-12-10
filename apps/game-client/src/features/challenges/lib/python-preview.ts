import runtime from 'skulpt/dist/skulpt.min.js?url';
import library from 'skulpt/dist/skulpt-stdlib.js?url';
import harness from './python-preview-worker.js?raw';
import type { Challenge, RunResult } from './challenge-api';

type Example = Challenge['testCases'][number];
type Outcome = { status: string; output: string };

async function loadScript(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Could not load the Python preview.');
  return response.text();
}

let interpreter: Promise<string> | undefined;

// The frame has an opaque origin. Only the worker interprets the program, and
// the parent owns the deadline. The frame and worker receive no session data.
function example(
  program: string,
  source: string,
  input: string,
  signal?: AbortSignal,
): Promise<Outcome> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const frame = document.createElement('iframe');
    frame.hidden = true;
    frame.title = 'Python example runner';
    frame.sandbox.add('allow-scripts');
    const channel = new MessageChannel();
    const abort = () => {
      cleanup();
      reject(new DOMException('Preview stopped', 'AbortError'));
    };
    const cleanup = () => {
      signal?.removeEventListener('abort', abort);
      clearTimeout(timer);
      channel.port1.close();
      frame.remove();
    };
    const finish = (outcome: Outcome) => {
      cleanup();
      resolve(outcome);
    };
    const timer = window.setTimeout(() => {
      finish({ status: 'TIME_LIMIT_EXCEEDED', output: 'Python example timed out.' });
    }, 6000);
    channel.port1.onmessage = (event: MessageEvent<Outcome>) => {
      const { status, output } = event.data;
      if (
        typeof output === 'string' &&
        ['EXECUTED', 'RUNTIME_ERROR', 'TIME_LIMIT_EXCEEDED'].includes(status)
      )
        finish({ status, output: output.slice(0, 64000) });
    };
    frame.srcdoc = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; worker-src blob:; connect-src 'none'">
      <script>onmessage = function(event) {
        if(event.source !== parent) return;
        const [port] = event.ports;
        const url = URL.createObjectURL(new Blob([event.data.program],{type:'text/javascript'}));
        const worker = new Worker(url);
        worker.onmessage = e => {worker.terminate(); URL.revokeObjectURL(url); port.postMessage(e.data)};
        worker.onerror = () => {worker.terminate(); port.postMessage({status:'RUNTIME_ERROR',output:'Python preview failed to start.'})};
        worker.postMessage({source:event.data.source,input:event.data.input});
      };</script>`;
    frame.onload = () => {
      frame.contentWindow?.postMessage({ program, source, input }, '*', [channel.port2]);
    };
    signal?.addEventListener('abort', abort, { once: true });
    document.body.append(frame);
  });
}

export async function previewPython(
  source: string,
  tests: Example[],
  signal?: AbortSignal,
): Promise<RunResult> {
  if (!interpreter)
    interpreter = Promise.all([loadScript(runtime), loadScript(library)])
      .then((parts) => parts.join('\n') + '\n' + harness)
      .catch((error: unknown) => {
        interpreter = undefined;
        throw error;
      });
  const program = await interpreter;
  const result: RunResult = { browserPreview: true, status: 'ACCEPTED', results: [] };
  if (!tests.length) throw new Error('No visible examples are available.');
  for (const test of tests) {
    const outcome = await example(program, source, test.input, signal);
    const normalize = (s: string) =>
      s
        .replace(/\r\n?/g, '\n')
        .replace(/[ \t]+$/gm, '')
        .trimEnd();
    const passed =
      outcome.status === 'EXECUTED' && normalize(outcome.output) === normalize(test.expectedOutput);
    result.results.push({ testCaseId: test.id, passed, output: outcome.output });
    if (outcome.status !== 'EXECUTED')
      return { ...result, status: outcome.status, runtimeOutput: outcome.output };
    if (!passed) result.status = 'WRONG_ANSWER';
  }
  return result;
}
