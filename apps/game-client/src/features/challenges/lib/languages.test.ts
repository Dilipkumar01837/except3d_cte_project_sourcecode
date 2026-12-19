import { it, expect, vi } from 'vitest';
import { initialLanguage, languageOptions, loadLanguages } from './languages';
import { apiClient } from '@/shared/lib/api-client';
it('disables offline languages and restores only the fallback draft', () => {
  const options = languageOptions(['JAVA', 'PYTHON'], ['PYTHON']);
  expect(options[0]).toMatchObject({ disabled: true, label: 'Java (unavailable)' });
  expect(initialLanguage(['JAVA', 'PYTHON'], ['PYTHON'], 'JAVA')).toBe('PYTHON');
  expect(initialLanguage(['JAVA'], ['PYTHON'])).toBeUndefined();
});
it('fails open if the lookup fails', async () => {
  vi.spyOn(apiClient, 'get').mockRejectedValueOnce(new Error('offline'));
  expect(languageOptions(['JAVA', 'PYTHON'], await loadLanguages()).every((o) => !o.disabled)).toBe(
    true,
  );
});
