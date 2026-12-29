import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { prisma } from '@/lib/prisma';

const reviewSchema = z.object({
  orderId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(2).max(500),
});

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    const body = await req.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message ?? 'Đánh giá không hợp lệ.',
        'VALIDATION_ERROR',
      );
    }

    const order = await prisma.order.findUnique({
      where: { id: parsed.data.orderId },
    });
    if (!order)
      throw new AppError(404, 'Không tìm thấy đơn hàng.', 'ORDER_NOT_FOUND');
    if (order.buyerId !== session.userId) {
      throw new AppError(
        403,
        'Chỉ người mua của đơn hàng mới có thể đánh giá.',
        'FORBIDDEN',
      );
    }
    if (order.status !== 'COMPLETED') {
      throw new AppError(
        409,
        'Chỉ được đánh giá sau khi đơn hàng đã hoàn tất nhận hàng.',
        'ORDER_NOT_COMPLETED',
      );
    }

    try {
      const result = await prisma.$transaction(async (tx) => {
        const review = await tx.transactionReview.create({
          data: {
            orderId: order.id,
            reviewerId: session.userId,
            targetUserId: order.sellerId,
            rating: parsed.data.rating,
            comment: parsed.data.comment,
          },
        });

        const agg = await tx.transactionReview.aggregate({
          where: { targetUserId: order.sellerId },
          _avg: { rating: true },
        });

        const newTrust = Number((agg._avg.rating ?? 5.0).toFixed(2));
        await tx.studentUser.update({
          where: { id: order.sellerId },
          data: { trustScore: newTrust },
        });

        return { review, trustScore: newTrust };
      });

      return ok(result, 201);
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new AppError(
          409,
          'Bạn đã đánh giá đơn hàng này rồi.',
          'ALREADY_REVIEWED',
        );
      }
      throw err;
    }
  } catch (err) {
    return handleApiError(err);
  }
}
