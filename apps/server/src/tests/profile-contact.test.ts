import { describe, expect, it } from 'vitest';
import { registerSchema, updateProfileSchema } from '../modules/auth/auth.schema.js';

const contactSchema = registerSchema.pick({ collegeName: true, stream: true, mobileNumber: true });
describe('education and contact fields', () => {
  it('keeps existing profiles valid', () => {
    expect(updateProfileSchema.safeParse({ displayName: 'Player' }).success).toBe(true);
  });
  it('accepts and trims education and phone details', () => {
    expect(
      contactSchema.parse({
        collegeName: ' College ',
        stream: ' CSE ',
        mobileNumber: '+91 98765 43210',
      }),
    ).toMatchObject({ collegeName: 'College', stream: 'CSE', mobileNumber: '+91 98765 43210' });
  });
  it.each([{}, { collegeName: '', stream: 'CSE' }, { collegeName: 'College', stream: '   ' }])(
    'rejects missing or blank education details',
    (input) => {
      expect(contactSchema.safeParse(input).success).toBe(false);
    },
  );
  it('allows an omitted mobile number', () => {
    expect(contactSchema.safeParse({ collegeName: 'College', stream: 'CSE' }).success).toBe(true);
  });
  it('rejects invalid phones and oversized education fields', () => {
    expect(
      contactSchema.safeParse({ collegeName: 'College', stream: 'CSE', mobileNumber: 'call me' })
        .success,
    ).toBe(false);
    expect(contactSchema.safeParse({ collegeName: 'a'.repeat(151), stream: 'CSE' }).success).toBe(
      false,
    );
    expect(
      contactSchema.safeParse({ collegeName: 'College', stream: 'a'.repeat(101) }).success,
    ).toBe(false);
  });
  it('preserves the fields during registration validation', () => {
    expect(
      registerSchema.parse({
        email: 'learner@example.com',
        username: 'learner',
        password: 'Password123',
        collegeName: 'College',
        stream: 'CSE',
        mobileNumber: '9876543210',
      }).mobileNumber,
    ).toBe('9876543210');
  });
});
