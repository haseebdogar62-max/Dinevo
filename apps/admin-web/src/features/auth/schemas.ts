import { z } from 'zod';

const email = z.string().trim().min(1, 'required').pipe(z.email('invalidEmail'));
const newPassword = z.string().min(8, 'passwordTooShort').max(72, 'tooLong');

export const signInSchema = z.object({
  email,
  password: z.string().min(1, 'required'),
});

export const signUpSchema = z
  .object({
    fullName: z.string().trim().min(2, 'tooShort').max(120, 'tooLong'),
    email,
    password: newPassword,
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'passwordsDontMatch',
  });

export const forgotSchema = z.object({ email });

export const resetSchema = z
  .object({ password: newPassword, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'passwordsDontMatch',
  });
