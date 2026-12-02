// This process has no application credentials. Every case gets a new WebAssembly
// guest with no host callbacks, filesystem, sockets, timers, or other cases.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { getQuickJS } from 'quickjs-emscripten';

const require = createRequire(import.meta.url);
const distribution = ['skulpt.min.js', 'skulpt-stdlib.js'].map((file) =>
  readFileSync(require.resolve('skulpt/dist/' + file), 'utf8'),
);
const quickJS = await getQuickJS();
const job = JSON.parse(readFileSync(0, 'utf8'));
const outcomes = [];
const harness = `
  (() => {
    let output = '';
    let index = 0;
    const lines = stdin.replace(/\\r\\n/g, '\\n').split('\\n');
    if (lines[lines.length - 1] === '') lines.pop();
    Sk.configure({
      __future__: Sk.python3,
      read(name) {
        if (typeof Sk.builtinFiles.files[name] !== 'string') throw new Error('Module unavailable: ' + name);
        return Sk.builtinFiles.files[name];
      },
      inputfun() {
        if (index >= lines.length) throw new Sk.builtin.EOFError('End of input');
        return lines[index++];
      },
      output(s) {
        if (output.length + s.length > 64000) throw new Error('Output limit exceeded');
        output += s;
      }
    });
    try {
      Sk.importMainWithBody('main', false, source, false);
      return 'O' + output;
    } catch (error) {
      return 'E' + String(error).slice(0, 4096);
    }
  })()
`;

for (const input of job.inputs) {
  const ctx = quickJS.newContext();
  try {
    ctx.runtime.setMemoryLimit(Math.min(job.memoryLimitMb, 48) * 1024 * 1024);
    ctx.runtime.setMaxStackSize(1024 * 1024);
    for (const script of ['var self=globalThis;', ...distribution]) {
      ctx.unwrapResult(ctx.evalCode(script)).dispose();
    }
    for (const [name, value] of [
      ['stdin', input],
      ['source', job.sourceCode],
    ]) {
      const handle = ctx.newString(value);
      ctx.setProp(ctx.global, name, handle);
      handle.dispose();
    }
    const start = performance.now();
    const deadline = start + Math.min(job.timeLimitMs, 5000);
    ctx.runtime.setInterruptHandler(() => performance.now() >= deadline);
    const result = ctx.evalCode(harness);
    const executionTimeMs = Math.round(performance.now() - start);
    if (result.error) {
      result.error.dispose();
      outcomes.push({
        status: performance.now() >= deadline ? 'TIME_LIMIT_EXCEEDED' : 'RUNTIME_ERROR',
        output: 'Python execution stopped.',
        executionTimeMs,
      });
      break;
    }
    const value = ctx.getString(result.value);
    result.value.dispose();
    const output = value.slice(1, 64001);
    const status = value[0] === 'O' ? 'EXECUTED' : 'RUNTIME_ERROR';
    outcomes.push({ status, output, executionTimeMs });
    if (status !== 'EXECUTED') break;
  } finally {
    ctx.dispose();
  }
}
process.stdout.write(JSON.stringify(outcomes));
