import { z } from 'zod';
import { requireAuth } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { buildVietQrUrl } from '@/lib/payment/vietqr';
import { prisma } from '@/lib/prisma';

const withdrawalSchema = z.object({
  amount: z.number().int().min(10000, 'Số tiền rút tối thiểu 10.000đ.'),
  bankId: z.string().trim().min(2).max(20),
  bankAccountNo: z.string().trim().min(6).max(30),
  bankAccountName: z.string().trim().min(2).max(80),
});

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    const body = await req.json();
    const parsed = withdrawalSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message ?? 'Yêu cầu rút tiền không hợp lệ.',
        'VALIDATION_ERROR',
      );
    }

    const { amount, bankId, bankAccountNo, bankAccountName } = parsed.data;
    const withdrawalCode = `WD${Date.now().toString().slice(-8)}`;
    const qrUrl = buildVietQrUrl({
      bankId: bankId.toUpperCase(),
      accountNo: bankAccountNo,
      accountName: bankAccountName.toUpperCase(),
      amount,
      addInfo: `RUT TIEN ${withdrawalCode}`,
    });

    const withdrawal = await prisma.$transaction(async (tx) => {
      const seller = await tx.studentUser.findUniqueOrThrow({
        where: { id: session.userId },
      });
      if (seller.walletBalance < amount) {
        throw new AppError(
          400,
          'Số dư ví không đủ để thực hiện lệnh rút.',
          'INSUFFICIENT_BALANCE',
        );
      }

      await tx.studentUser.update({
        where: { id: session.userId },
        data: { walletBalance: { decrement: amount } },
      });

      return tx.withdrawalRequest.create({
        data: {
          withdrawalCode,
          sellerId: session.userId,
          amount,
          bankId: bankId.toUpperCase(),
          bankAccountNo,
          bankAccountName: bankAccountName.toUpperCase(),
          qrUrl,
          status: 'PENDING',
        },
      });
    });

    return ok({ withdrawal }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
