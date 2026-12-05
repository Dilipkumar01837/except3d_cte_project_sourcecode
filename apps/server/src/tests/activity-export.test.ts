import { describe, expect, it, vi } from 'vitest';
vi.mock('../shared/lib/prisma.js', () => ({ prisma: {} }));
import { csvCell } from '../modules/admin/activity.controller.js';
describe('activity CSV', () => {
  it('escapes quotes and preserves commas and newlines', () => {
    expect(csvCell('a,"b"\nc')).toBe('"a,""b""\nc"');
  });
  it.each(['=SUM(A1)', '+123', '-1', '@name', '  =1'])(
    'neutralizes spreadsheet formulas %s',
    (value) => {
      expect(csvCell(value).startsWith('"\'')).toBe(true);
    },
  );
  it('handles missing values', () => {
    expect(csvCell(null)).toBe('""');
  });
});
