import crypto from 'node:crypto';
import { z } from 'zod';
import { LISTING_QUOTA_PRICE_VND } from '@/config/campus.config';
import { requirePermission } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { getPlatformVietQrUrl } from '@/lib/payment/vietqr';
import { prisma } from '@/lib/prisma';

const quotaPurchaseSchema = z.object({
  slots: z.number().int().min(1).max(20),
  paymentMethod: z.enum(['WALLET', 'VIETQR']),
});

export async function GET() {
  try {
    const session = await requirePermission(
      'marketplace:trade',
      '127.0.0.1',
      'Quản trị viên không mua lượt đăng bài.',
    );
    const [user, purchases] = await Promise.all([
      prisma.studentUser.findUniqueOrThrow({
        where: { id: session.userId },
        select: { freeListingQuota: true, walletBalance: true },
      }),
      prisma.listingQuotaPurchase.findMany({
        where: { userId: session.userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);
    return ok({
      freeListingQuota: user.freeListingQuota,
      walletBalance: user.walletBalance,
      pricePerSlot: LISTING_QUOTA_PRICE_VND,
      purchases,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requirePermission(
      'marketplace:trade',
      req.headers.get('x-forwarded-for')?.split(',')[0] || '127.0.0.1',
      'Quản trị viên không mua lượt đăng bài.',
    );
    const body = await req.json();
    const parsed = quotaPurchaseSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message ?? 'Số lượng lượt đăng không hợp lệ.',
        'VALIDATION_ERROR',
      );
    }

    const { slots, paymentMethod } = parsed.data;
    const amount = slots * LISTING_QUOTA_PRICE_VND;
    const purchaseCode = `QUOTA${crypto.randomInt(100_000, 1_000_000)}`;

    if (paymentMethod === 'WALLET') {
      const result = await prisma.$transaction(async (tx) => {
        const deducted = await tx.studentUser.updateMany({
          where: {
            id: session.userId,
            walletBalance: { gte: amount },
          },
          data: {
            walletBalance: { decrement: amount },
            freeListingQuota: { increment: slots },
          },
        });
        if (deducted.count !== 1) {
          throw new AppError(
            400,
            'Số dư ví không đủ. Bạn có thể chuyển khoản VietQR để mua lượt đăng.',
            'INSUFFICIENT_BALANCE',
          );
        }

        const updatedUser = await tx.studentUser.findUniqueOrThrow({
          where: { id: session.userId },
          select: { walletBalance: true, freeListingQuota: true },
        });

        const purchase = await tx.listingQuotaPurchase.create({
          data: {
            purchaseCode,
            userId: session.userId,
            slots,
            amount,
            paymentMethod: 'VIETQR',
            status: 'PAID',
            paidAt: new Date(),
          },
        });

        await tx.walletTransaction.create({
          data: {
            userId: session.userId,
            type: 'QUOTA_PURCHASE',
            amount: -amount,
            balanceAfter: updatedUser.walletBalance,
            note: `Mua ${slots} lượt đăng tin (${purchaseCode})`,
          },
        });

        return {
          purchase,
          freeListingQuota: updatedUser.freeListingQuota,
          walletBalance: updatedUser.walletBalance,
        };
      });

      return ok(result, 201);
    }

    const qrUrl = getPlatformVietQrUrl(purchaseCode, amount);
    const purchase = await prisma.listingQuotaPurchase.create({
      data: {
        purchaseCode,
        userId: session.userId,
        slots,
        amount,
        paymentMethod: 'VIETQR',
        status: 'PENDING',
        qrUrl,
      },
    });

    return ok(
      {
        purchase,
        vietqrUrl: qrUrl,
        transferContent: `CAMPUS ${purchaseCode}`,
      },
      201,
    );
  } catch (err) {
    return handleApiError(err);
  }
}
