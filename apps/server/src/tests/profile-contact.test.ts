import { describe, expect, it } from 'vitest';
import { registerSchema, updateProfileSchema } from '../modules/auth/auth.schema.js';

const credentials = {
  email: 'learner@example.com',
  username: 'learner',
  password: 'Password123',
};

describe('education and contact fields', () => {
  it('keeps existing profiles valid', () => {
    expect(updateProfileSchema.safeParse({ displayName: 'Player' }).success).toBe(true);
  });

  it('accepts and trims branch and phone details', () => {
    expect(
      registerSchema.parse({
        ...credentials,
        collegeName: ' Test College ',
        branch: ' CSE ',
        year: 2,
        mobileNumber: ' +91 98765 43210 ',
      }),
    ).toMatchObject({
      branch: 'CSE',
      collegeName: 'Test College',
      year: 2,
      mobileNumber: '+91 98765 43210',
    });
  });

  it.each([
    { branch: '', year: 1 },
    { branch: '   ', year: 2 },
    { branch: 'CSE' },
    { branch: 'CSE', year: 0 },
    { branch: 'CSE', year: 5 },
    { branch: 'CSE', year: 1.5 },
  ])('rejects invalid branch or year values', (education) => {
    expect(registerSchema.safeParse({ ...credentials, collegeName: 'College', ...education }).success).toBe(false);
  });

  it('allows an omitted mobile number', () => {
    expect(registerSchema.safeParse({ ...credentials, collegeName: 'College', branch: 'CSE', year: 1 }).success).toBe(true);
  });

  it('rejects invalid phones and oversized branch names', () => {
    expect(
      registerSchema.safeParse({
        ...credentials,
        collegeName: 'College',
        branch: 'CSE',
        year: 1,
        mobileNumber: 'call me',
      }).success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({
        ...credentials,
        collegeName: 'College',
        branch: 'a'.repeat(101),
        year: 1,
      }).success,
    ).toBe(false);
  });

  it('requires college name for the new registration form', () => {
    expect(registerSchema.safeParse({ ...credentials, branch: 'CSE', year: 1 }).success).toBe(false);
    expect(registerSchema.safeParse({ ...credentials, collegeName: '   ', branch: 'CSE', year: 1 }).success).toBe(false);
  });

  it('continues accepting existing registration clients', () => {
    expect(
      registerSchema.safeParse({
        ...credentials,
        collegeName: 'College',
        stream: 'CSE',
      }).success,
    ).toBe(true);
  });
});
