import { z } from 'zod';
import { MIN_WITHDRAWAL_AMOUNT } from '@/config/campus.config';
import { requirePermission } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { createWithdrawalRequest } from '@/modules/withdrawals/withdrawal.service';

const withdrawalSchema = z.object({
  amount: z
    .number()
    .int()
    .min(
      MIN_WITHDRAWAL_AMOUNT,
      `Số tiền rút tối thiểu ${MIN_WITHDRAWAL_AMOUNT.toLocaleString('vi-VN')}đ.`,
    ),
  bankId: z.string().trim().min(2).max(20),
  bankAccountNo: z.string().trim().min(6).max(30),
  bankAccountName: z.string().trim().min(2).max(80),
});

export async function POST(req: Request) {
  try {
    const session = await requirePermission(
      'marketplace:trade',
      req.headers.get('x-forwarded-for')?.split(',')[0] || '127.0.0.1',
      'Quản trị viên không thực hiện rút tiền người bán.',
    );
    const body = await req.json();
    const parsed = withdrawalSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message ?? 'Yêu cầu rút tiền không hợp lệ.',
        'VALIDATION_ERROR',
      );
    }

    const withdrawal = await createWithdrawalRequest(
      session.userId,
      parsed.data,
    );

    return ok({ withdrawal }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
