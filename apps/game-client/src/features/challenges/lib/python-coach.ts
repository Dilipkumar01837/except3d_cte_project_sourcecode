// Only flag declarations that are invalid Python, not comments or printed examples.
export function looksLikeJavaScript(language: string, code: string) {
  return (
    language === 'PYTHON' &&
    !/'''|"""/.test(code) &&
    /^\s*(?:const|let|var)\s+(?:[\w$]+|\[[^\]\n]+\])\s*=/m.test(code)
  );
}

export const sumStarter = [
  '# Read the two battery charges',
  'a, b = map(int, input().split())',
  '# Change the expression inside print to combine both charges',
  'print(a)',
].join('\n');
