import { z } from 'zod';
import { requireAuth } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { prisma } from '@/lib/prisma';
import { transitionOrder } from '@/modules/orders/order-state-machine';

type Params = Promise<{ id: string }>;

const cancelSchema = z
  .object({
    reason: z.string().trim().max(300).optional(),
  })
  .optional();

export async function POST(req: Request, { params }: { params: Params }) {
  try {
    const session = await requireAuth();
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const parsed = cancelSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(400, 'Lý do hủy đơn không hợp lệ.', 'VALIDATION_ERROR');
    }

    const ipAddress =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';

    const existing = await prisma.order.findUnique({
      where: { id },
      select: { sellerId: true },
    });

    const actorRole =
      session.role === 'ADMIN'
        ? 'ADMIN'
        : existing?.sellerId === session.userId
          ? 'SELLER'
          : 'BUYER';

    const updated = await prisma.$transaction((tx) =>
      transitionOrder(tx, {
        orderId: id,
        toStatus: 'CANCELLED',
        actorRole,
        actorId: session.userId,
        reason:
          parsed.data?.reason ??
          (actorRole === 'SELLER'
            ? 'Người bán hủy chọn và mở lại tin đăng'
            : 'Người mua hủy yêu cầu đặt hẹn'),
        ipAddress,
      }),
    );

    return ok({ order: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
