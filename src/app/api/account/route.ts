import { z } from 'zod';
import { requireAuth } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { prisma } from '@/lib/prisma';

const bankSchema = z.object({
  bankId: z.string().trim().min(2).max(20),
  bankAccountNo: z.string().trim().min(6).max(30),
  bankAccountName: z.string().trim().min(2).max(80),
});

export async function GET() {
  try {
    const session = await requireAuth();
    const [user, listings, buyOrders, sellOrders, withdrawals] =
      await Promise.all([
        prisma.studentUser.findUniqueOrThrow({
          where: { id: session.userId },
          select: {
            id: true,
            studentCode: true,
            eduEmail: true,
            fullName: true,
            faculty: true,
            creditPoints: true,
            trustScore: true,
            role: true,
            freeListingQuota: true,
            walletBalance: true,
            bankId: true,
            bankAccountNo: true,
            bankAccountName: true,
          },
        }),
        prisma.listing.findMany({
          where: { sellerId: session.userId },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            slug: true,
            title: true,
            courseCode: true,
            price: true,
            pointValue: true,
            status: true,
            createdAt: true,
          },
        }),
        prisma.order.findMany({
          where: { buyerId: session.userId },
          orderBy: { createdAt: 'desc' },
          include: { meetingPoint: true, items: true },
        }),
        prisma.order.findMany({
          where: { sellerId: session.userId },
          orderBy: { createdAt: 'desc' },
          include: { meetingPoint: true, items: true },
        }),
        prisma.withdrawalRequest.findMany({
          where: { sellerId: session.userId },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

    return ok({ user, listings, buyOrders, sellOrders, withdrawals });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await requireAuth();
    const body = await req.json();
    const parsed = bankSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message ?? 'Thông tin ngân hàng không hợp lệ.',
        'VALIDATION_ERROR',
      );
    }

    const updated = await prisma.studentUser.update({
      where: { id: session.userId },
      data: {
        bankId: parsed.data.bankId.toUpperCase(),
        bankAccountNo: parsed.data.bankAccountNo,
        bankAccountName: parsed.data.bankAccountName.toUpperCase(),
      },
      select: {
        bankId: true,
        bankAccountNo: true,
        bankAccountName: true,
      },
    });

    return ok({ bank: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
