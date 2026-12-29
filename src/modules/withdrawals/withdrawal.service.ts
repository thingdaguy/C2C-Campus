import { MIN_WITHDRAWAL_AMOUNT } from '@/config/campus.config';
import { AppError } from '@/lib/http/api-response';
import { buildVietQrUrl } from '@/lib/payment/vietqr';
import { prisma } from '@/lib/prisma';

export interface CreateWithdrawalInput {
  amount: number;
  bankId: string;
  bankAccountNo: string;
  bankAccountName: string;
}

export async function createWithdrawalRequest(
  sellerId: string,
  input: CreateWithdrawalInput,
) {
  if (input.amount < MIN_WITHDRAWAL_AMOUNT) {
    throw new AppError(
      400,
      `Số tiền rút tối thiểu là ${MIN_WITHDRAWAL_AMOUNT.toLocaleString('vi-VN')}đ.`,
      'MIN_WITHDRAWAL_NOT_MET',
    );
  }

  const withdrawalCode = `WD${Date.now().toString().slice(-8)}`;
  const bankId = input.bankId.toUpperCase();
  const bankAccountName = input.bankAccountName.toUpperCase();
  const qrUrl = buildVietQrUrl({
    bankId,
    accountNo: input.bankAccountNo,
    accountName: bankAccountName,
    amount: input.amount,
    addInfo: `RUT TIEN ${withdrawalCode}`,
  });

  return prisma.$transaction(async (tx) => {
    const deducted = await tx.studentUser.updateMany({
      where: {
        id: sellerId,
        walletBalance: { gte: input.amount },
      },
      data: {
        walletBalance: { decrement: input.amount },
      },
    });

    if (deducted.count !== 1) {
      throw new AppError(
        400,
        'Số dư ví không đủ để thực hiện lệnh rút.',
        'INSUFFICIENT_BALANCE',
      );
    }

    const updatedUser = await tx.studentUser.findUniqueOrThrow({
      where: { id: sellerId },
      select: { walletBalance: true },
    });

    const withdrawal = await tx.withdrawalRequest.create({
      data: {
        withdrawalCode,
        sellerId,
        amount: input.amount,
        bankId,
        bankAccountNo: input.bankAccountNo,
        bankAccountName,
        qrUrl,
        status: 'PENDING',
      },
    });

    await tx.walletTransaction.create({
      data: {
        userId: sellerId,
        withdrawalId: withdrawal.id,
        type: 'WITHDRAWAL_HOLD',
        amount: -input.amount,
        balanceAfter: updatedUser.walletBalance,
        note: `Tạm giữ rút tiền ${withdrawalCode}`,
      },
    });

    return withdrawal;
  });
}
