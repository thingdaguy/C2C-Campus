import { z } from 'zod';
import { requireAuth } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { verifyHmacSignature } from '@/lib/payment/vietqr';
import { prisma } from '@/lib/prisma';
import { transitionOrder } from '@/modules/orders/order-state-machine';

const confirmSchema = z.object({
  orderId: z.string().min(1),
  signatureHash: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    const body = await req.json();
    const parsed = confirmSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        400,
        'Thiếu thông tin xác nhận thanh toán.',
        'VALIDATION_ERROR',
      );
    }

    const order = await prisma.order.findUnique({
      where: { id: parsed.data.orderId },
      include: { payment: true, items: { include: { listing: true } } },
    });
    if (!order || !order.payment) {
      throw new AppError(404, 'Không tìm thấy đơn hàng.', 'ORDER_NOT_FOUND');
    }

    if (order.buyerId !== session.userId) {
      throw new AppError(
        403,
        'Chỉ người mua của đơn hàng mới có thể xác nhận.',
        'FORBIDDEN',
      );
    }

    if (order.payment.method === 'VIETQR') {
      throw new AppError(
        403,
        'Đơn VietQR chỉ được xác nhận tự động khi hệ thống nhận được chuyển khoản qua SePay.',
        'VIETQR_REQUIRES_WEBHOOK',
      );
    }

    const validSig = verifyHmacSignature(
      order.orderCode,
      order.payment.amount,
      order.payment.method,
      parsed.data.signatureHash,
    );

    if (!validSig) {
      await prisma.securityAuditLog.create({
        data: {
          userId: session.userId,
          action: `INVALID_PAYMENT_SIGNATURE:${order.orderCode}`,
          targetType: 'ORDER',
          targetId: order.id,
          ipAddress:
            req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
            '127.0.0.1',
          riskLevel: 'HIGH',
        },
      });
      throw new AppError(
        403,
        'Chữ ký HMAC-SHA256 không hợp lệ. Đã ghi nhật ký bảo mật.',
        'INVALID_SIGNATURE',
      );
    }

    const ipAddress =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';

    const updated = await prisma.$transaction(async (tx) => {
      const paid = await transitionOrder(tx, {
        orderId: order.id,
        toStatus: 'PAID',
        actorRole: 'BUYER',
        actorId: session.userId,
        ipAddress,
      });

      await tx.behaviorEvent.create({
        data: {
          userId: session.userId,
          sessionId: `confirm_${order.orderCode}`,
          eventType: 'purchase',
          courseCode: order.items[0]?.listing.courseCode ?? 'GENERAL',
          utmSource: 'direct',
          utmCampaign: 'checkout',
          deviceType: 'desktop',
        },
      });

      return paid;
    });

    return ok({ order: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
