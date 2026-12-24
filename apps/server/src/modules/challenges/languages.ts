import { hostedLanguages } from './jdoodle.js';
import { ProgrammingLanguage } from '@prisma/client';
import { env } from '../../config/index.js';
import { portablePythonEnabled } from './python-wasm.js';

const labels: Record<ProgrammingLanguage, string> = {
  PYTHON: 'Python',
  JAVA: 'Java',
  CPP: 'C++',
  GO: 'Go',
  TYPESCRIPT: 'TypeScript',
  JAVASCRIPT: 'JavaScript',
  RUST: 'Rust',
};
let cached: { expires: number; probe: Promise<boolean> } | undefined;
export function resetProbe() {
  cached = undefined;
}

async function probeRunner() {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<boolean>((resolve) => {
      timer = setTimeout(() => {
        controller.abort();
        resolve(false);
      }, 2000);
    });
    const check = fetch(env.codeRunnerUrl + '/health', {
      headers: { Authorization: 'Bearer ' + env.codeRunnerToken },
      signal: controller.signal,
      redirect: 'error',
    }).then((r) => r.ok);
    return await Promise.race([check, timeout]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
export async function getGradableLanguages(fresh = false) {
  if (fresh || !cached || Date.now() >= cached.expires)
    cached = { expires: Date.now() + 30000, probe: probeRunner() };
  const online = await cached.probe;
  const hosted = online ? [] : await hostedLanguages(fresh);
  const languages = Object.values(ProgrammingLanguage);
  const available = languages.filter(
    (lang) => online || hosted.includes(lang) || (lang === 'PYTHON' && portablePythonEnabled()),
  );
  const unavailable = languages
    .filter((lang) => !available.includes(lang))
    .map((language) => ({
      language,
      reason: labels[language] + ' grading is temporarily unavailable.',
    }));
  return { available, unavailable };
}
