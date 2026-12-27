import { z } from 'zod';
export const adminQuerySchema = z.object({
  q: z.string().trim().max(120).default(''),
  status: z.string().max(30).default(''),
  page: z.coerce.number().int().min(1).catch(1),
  targetId: z.string().max(100).optional(),
  risk: z.enum(['', 'LOW', 'MEDIUM', 'HIGH']).catch(''),
});
export type AdminQuery = z.infer<typeof adminQuerySchema>;
export const moderationSchema = z.object({
  status: z.enum(['ACTIVE', 'HIDDEN']),
  reason: z.string().trim().min(3, 'Nhập lý do ít nhất 3 ký tự.').max(500),
});
export const rejectWithdrawalSchema = z.object({
  reason: z.string().trim().min(3, 'Vui lòng ghi lý do từ chối.').max(500),
});
export const markPaidSchema = z.object({
  bankRefCode: z.string().trim().max(80).optional(),
});
export const PAGE_SIZE = 15;
