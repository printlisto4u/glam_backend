const { z } = require('zod');

const passwordRule = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password is too long')
  .regex(/[a-z]/, 'Password needs a lowercase letter')
  .regex(/[A-Z]/, 'Password needs an uppercase letter')
  .regex(/\d/, 'Password needs a number');

const login = z.object({
  identifier: z.string().trim().min(3, 'Enter your email or phone number').max(120),
  password: z.string().min(1, 'Password is required').max(72),
});

const changePassword = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordRule,
  })
  .refine((d) => d.currentPassword !== d.newPassword, {
    message: 'New password must be different from the current one',
    path: ['newPassword'],
  });

const forgotPassword = z.object({
  identifier: z.string().trim().min(3, 'Enter your email or phone number').max(120),
});

const resetPassword = z.object({
  token: z.string().min(20, 'Invalid reset token'),
  newPassword: passwordRule,
});

module.exports = { login, changePassword, forgotPassword, resetPassword, passwordRule };
