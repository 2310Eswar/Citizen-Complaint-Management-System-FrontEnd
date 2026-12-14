import { z } from 'zod';

const PASSWORD_COMPLEXITY_REGEX = /^(?=.*[A-Za-z])(?=.*[\d\W_]).{10,128}$/;
const MOBILE_REGEX = /^\+?[1-9]\d{7,14}$/;

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'validation.required'),
  password: z.string().min(1, 'validation.required'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'validation.fullNameMin').max(150),
    email: z
      .string()
      .trim()
      .refine((val) => val === '' || z.string().email().safeParse(val).success, {
        message: 'validation.emailInvalid',
      }),
    mobile: z
      .string()
      .trim()
      .refine((val) => val === '' || MOBILE_REGEX.test(val), {
        message: 'validation.mobileInvalid',
      }),
    password: z
      .string()
      .min(10, 'validation.passwordMin')
      .regex(PASSWORD_COMPLEXITY_REGEX, 'validation.passwordComplexity'),
  })
  .refine((data) => data.email.length > 0 || data.mobile.length > 0, {
    message: 'validation.emailOrMobileRequired',
    path: ['email'],
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;

export const verifyOtpSchema = z.object({
  otp: z.string().trim().regex(/^\d{6}$/, 'validation.otpFormat'),
});

export type VerifyOtpFormValues = z.infer<typeof verifyOtpSchema>;

export const forgotPasswordSchema = z.object({
  identifier: z.string().trim().min(1, 'validation.required'),
});

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    otp: z.string().trim().regex(/^\d{6}$/, 'validation.otpFormat'),
    newPassword: z
      .string()
      .min(10, 'validation.passwordMin')
      .regex(PASSWORD_COMPLEXITY_REGEX, 'validation.passwordComplexity'),
    confirmPassword: z.string().min(1, 'validation.required'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'validation.passwordsMismatch',
    path: ['confirmPassword'],
  });

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'validation.required'),
    newPassword: z
      .string()
      .min(10, 'validation.passwordMin')
      .regex(PASSWORD_COMPLEXITY_REGEX, 'validation.passwordComplexity'),
    confirmPassword: z.string().min(1, 'validation.required'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'validation.passwordsMismatch',
    path: ['confirmPassword'],
  });

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;
