import { requireAuth } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { prisma } from '@/lib/prisma';

type Params = Promise<{ id: string }>;

export async function POST(_req: Request, { params }: { params: Params }) {
  try {
    const session = await requireAuth();
    const { id } = await params;

    const order = await prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!order)
      throw new AppError(404, 'Không tìm thấy đơn hàng.', 'ORDER_NOT_FOUND');

    if (order.buyerId !== session.userId && session.role !== 'ADMIN') {
      throw new AppError(
        403,
        'Chỉ người mua hoặc Admin mới có thể xác nhận nhận hàng.',
        'FORBIDDEN',
      );
    }

    if (order.status === 'COMPLETED') {
      return ok({ order });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const completed = await tx.order.update({
        where: { id: order.id },
        data: { status: 'COMPLETED' },
      });

      for (const item of order.items) {
        await tx.listing.update({
          where: { id: item.listingId },
          data: { status: 'SOLD' },
        });
      }

      if (order.totalAmount > 0) {
        await tx.studentUser.update({
          where: { id: order.sellerId },
          data: { walletBalance: { increment: order.totalAmount } },
        });
      }

      return completed;
    });

    return ok({ order: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
