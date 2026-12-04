import { describe, expect, it } from 'vitest';
import { registerSchema, updateProfileSchema } from '../modules/auth/auth.schema.js';

describe('education and contact fields', () => {
  it('keeps existing profiles valid', () => {
    expect(updateProfileSchema.safeParse({ displayName: 'Player' }).success).toBe(true);
  });
  it('accepts and trims optional education and phone details', () => {
    expect(
      updateProfileSchema.parse({
        collegeName: ' College ',
        stream: ' CSE ',
        mobileNumber: '+91 98765 43210',
      }),
    ).toMatchObject({ collegeName: 'College', stream: 'CSE', mobileNumber: '+91 98765 43210' });
  });
  it('allows clearing details', () => {
    expect(
      updateProfileSchema.safeParse({ collegeName: '', stream: '', mobileNumber: '' }).success,
    ).toBe(true);
  });
  it('rejects invalid phones and oversized education fields', () => {
    expect(updateProfileSchema.safeParse({ mobileNumber: 'call me' }).success).toBe(false);
    expect(updateProfileSchema.safeParse({ collegeName: 'a'.repeat(151) }).success).toBe(false);
    expect(updateProfileSchema.safeParse({ stream: 'a'.repeat(101) }).success).toBe(false);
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
