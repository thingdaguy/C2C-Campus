import { getSessionUser } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { prisma } from '@/lib/prisma';
import { getGuestSessionId } from '@/modules/orders/guest-session';

type Params = Promise<{ id: string }>;

export async function GET(_req: Request, { params }: { params: Params }) {
  try {
    const [session, guestSessionId] = await Promise.all([
      getSessionUser(),
      getGuestSessionId(),
    ]);
    if (!session && !guestSessionId) {
      throw new AppError(
        401,
        'Vui lòng đăng nhập để xem thông tin đơn hàng.',
        'UNAUTHORIZED',
      );
    }

    const { id } = await params;
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        items: { include: { listing: true } },
        payment: true,
        meetingPoint: true,
        dispute: true,
        reviews: true,
      },
    });
    if (!order) {
      throw new AppError(404, 'Không tìm thấy đơn hàng.', 'ORDER_NOT_FOUND');
    }

    const isOwner =
      (session &&
        (order.buyerId === session.userId ||
          order.sellerId === session.userId ||
          session.role === 'ADMIN')) ||
      (!order.buyerId &&
        guestSessionId &&
        order.guestSessionId === guestSessionId);

    if (!isOwner) {
      throw new AppError(403, 'Không có quyền xem đơn hàng này.', 'FORBIDDEN');
    }

    return ok({ order });
  } catch (err) {
    return handleApiError(err);
  }
}
