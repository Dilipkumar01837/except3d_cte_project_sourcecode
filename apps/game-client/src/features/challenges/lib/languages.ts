import { apiClient } from '@/shared/lib/api-client';
import type { Language } from './challenge-api';
const names: Record<Language, string> = {
  PYTHON: 'Python',
  JAVA: 'Java',
  CPP: 'C++',
  GO: 'Go',
  TYPESCRIPT: 'TypeScript',
  JAVASCRIPT: 'JavaScript',
  RUST: 'Rust',
};
export async function loadLanguages(): Promise<Language[] | undefined> {
  try {
    const { data } = await apiClient.get<{ data: { available: Language[] } }>(
      '/challenges/languages',
      { timeout: 5000 },
    );
    return Array.isArray(data.data.available) ? data.data.available : undefined;
  } catch {
    return undefined;
  }
}
export function languageOptions(supported: Language[], available?: Language[]) {
  return supported.map((value) => {
    const disabled = available !== undefined && !available.includes(value);
    return { value, disabled, label: names[value] + (disabled ? ' (unavailable)' : '') };
  });
}
export function reason(supported: Language[], available?: Language[]) {
  if (!available || supported.some((lang) => available.includes(lang))) return '';
  return supported.map((lang) => names[lang]).join(' / ') + ' grading is temporarily unavailable.';
}
export function initialLanguage(
  supported: Language[],
  available: Language[] | undefined,
  preferred: Language = 'PYTHON',
) {
  const options = languageOptions(supported, available).filter((o) => !o.disabled);
  return options.find((o) => o.value === preferred)?.value ?? options[0]?.value;
}
