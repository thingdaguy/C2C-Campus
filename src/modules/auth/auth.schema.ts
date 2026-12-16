import { z } from 'zod';

const EDU_EMAIL_REGEX = /^[a-z0-9._%+-]+@([a-z0-9-]+\.)*edu\.vn$/i;

export const registerSchema = z.object({
  eduEmail: z
    .string()
    .trim()
    .email('Email không hợp lệ.')
    .regex(
      EDU_EMAIL_REGEX,
      'Bắt buộc sử dụng email sinh viên có đuôi .edu.vn.',
    ),
  studentCode: z
    .string()
    .trim()
    .min(6, 'Mã số sinh viên tối thiểu 6 ký tự.')
    .max(20, 'Mã số sinh viên tối đa 20 ký tự.'),
  fullName: z.string().trim().min(2, 'Họ tên tối thiểu 2 ký tự.').max(80),
  faculty: z.string().trim().min(2, 'Vui lòng chọn khoa.').max(80),
  password: z.string().min(8, 'Mật khẩu tối thiểu 8 ký tự.').max(72),
  referralCode: z.string().trim().optional(),
});

export const verifyOtpSchema = z.object({
  eduEmail: z.string().trim().email('Email không hợp lệ.'),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Mã OTP phải gồm 6 chữ số.'),
  referralCode: z.string().trim().optional(),
});

export const loginSchema = z.object({
  eduEmail: z
    .string()
    .trim()
    .email('Email không hợp lệ.')
    .regex(EDU_EMAIL_REGEX, 'Vui lòng đăng nhập bằng email .edu.vn.'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu.'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
