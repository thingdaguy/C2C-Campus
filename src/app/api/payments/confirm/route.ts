import crypto from 'node:crypto';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { verifyHmacSignature } from '@/lib/payment/vietqr';
import { prisma } from '@/lib/prisma';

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

    const qrCheckinToken = crypto.randomBytes(12).toString('hex');
    const updated = await prisma.$transaction(async (tx) => {
      if (order.payment!.method === 'CREDIT_POINTS' && order.totalPoints > 0 && order.buyerId) {
        await tx.studentUser.update({
          where: { id: order.buyerId },
          data: { creditPoints: { decrement: order.totalPoints } },
        });
        await tx.studentUser.update({
          where: { id: order.sellerId },
          data: { creditPoints: { increment: order.totalPoints } },
        });
      }

      const paid = await tx.order.update({
        where: { id: order.id },
        data: { status: 'PAID', qrCheckinToken },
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
