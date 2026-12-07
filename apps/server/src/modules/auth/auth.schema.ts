import { z } from 'zod';

const registerCredentialsSchema = z.object({
  email: z.string().email('Invalid email address'),
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters')
    .max(20, 'Username must be at most 20 characters')
    .regex(/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(100, 'Password too long')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

const registerOptionalProfileFields = {
  mobileNumber: z
    .string()
    .trim()
    .regex(/^(?:\+?[0-9][0-9 ()-]{5,23}[0-9])?$/, 'Enter a valid mobile number')
    .optional(),
  displayName: z.string().min(2).max(50).optional(),
};

const studentRegistrationSchema = registerCredentialsSchema.extend({
  collegeName: z.string().trim().min(1, 'College name is required').max(150),
  branch: z.string().trim().min(1, 'Branch is required').max(100),
  year: z.number().int().min(1).max(4),
  ...registerOptionalProfileFields,
});

const legacyRegistrationSchema = registerCredentialsSchema.extend({
  collegeName: z.string().trim().min(1, 'College name is required').max(150),
  stream: z.string().trim().min(1, 'Stream is required').max(100),
  ...registerOptionalProfileFields,
});

export const registerSchema = z.union([studentRegistrationSchema, legacyRegistrationSchema]);

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('Invalid email address'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Token is required'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(100, 'Password too long')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

export const updateProfileSchema = z.object({
  displayName: z.string().min(2).max(50).optional(),
  bio: z.string().max(300).optional(),
  avatarUrl: z.string().url().optional().nullable(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
