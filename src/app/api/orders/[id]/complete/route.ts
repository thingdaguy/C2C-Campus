import { requireAuth } from '@/lib/auth/session';
import { handleApiError, ok } from '@/lib/http/api-response';
import { prisma } from '@/lib/prisma';
import { transitionOrder } from '@/modules/orders/order-state-machine';

type Params = Promise<{ id: string }>;

export async function POST(req: Request, { params }: { params: Params }) {
  try {
    const session = await requireAuth();
    const { id } = await params;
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
        toStatus: 'COMPLETED',
        actorRole,
        actorId: session.userId,
        ipAddress,
      }),
    );

    return ok({ order: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
