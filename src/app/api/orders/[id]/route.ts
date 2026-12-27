import { requireAuth } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { prisma } from '@/lib/prisma';

type Params = Promise<{ id: string }>;

export async function GET(_req: Request, { params }: { params: Params }) {
  try {
    const session = await requireAuth();
    const { id } = await params;
    const order = await prisma.order.findUnique({
      where: { id },
      include: { items: true, payment: true, meetingPoint: true },
    });
    if (!order) {
      throw new AppError(404, 'Không tìm thấy đơn hàng.', 'ORDER_NOT_FOUND');
    }
    if (
      order.buyerId !== session.userId &&
      order.sellerId !== session.userId &&
      session.role !== 'ADMIN'
    ) {
      throw new AppError(403, 'Không có quyền xem đơn hàng này.', 'FORBIDDEN');
    }
    return ok({ order });
  } catch (err) {
    return handleApiError(err);
  }
}
