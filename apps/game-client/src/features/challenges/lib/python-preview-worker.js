/* global Sk */
self.onmessage = async ({ data }) => {
  let output = '';
  const lines = data.input.replace(/\r\n/g, '\n').split('\n');
  if (lines.at(-1) === '') lines.pop();
  let index = 0;
  try {
    Sk.configure({
      __future__: Sk.python3,
      execLimit: 2000,
      output: (chunk) => {
        if (output.length + chunk.length > 64000) throw new Error('Output limit exceeded.');
        output += chunk;
      },
      inputfun: () => {
        if (index >= lines.length) throw new Sk.builtin.EOFError('No more example input.');
        return lines[index++];
      },
      read: (name) => {
        const file = Sk.builtinFiles.files[name];
        if (typeof file !== 'string')
          throw new Error('Module unavailable in browser Python: ' + name);
        return file;
      },
    });
    await Sk.misceval.asyncToPromise(() =>
      Sk.importMainWithBody('<stdin>', false, data.source, true),
    );
    self.postMessage({ status: 'EXECUTED', output });
  } catch (error) {
    const message = String(error);
    self.postMessage({
      status: message.includes('TimeLimitError') ? 'TIME_LIMIT_EXCEEDED' : 'RUNTIME_ERROR',
      output: message.slice(0, 64000),
    });
  }
};
