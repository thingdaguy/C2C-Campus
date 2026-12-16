import crypto from 'node:crypto';
import { handleApiError, ok, fail } from '@/lib/http/api-response';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const expectedToken =
      process.env.SEPAY_WEBHOOK_TOKEN || 'campus-sepay-webhook-token-2026';
    const providedToken = authHeader.replace(/^Apikey\s+/i, '').trim();

    if (!providedToken || providedToken !== expectedToken) {
      const anyAdmin = await prisma.studentUser.findFirst({
        select: { id: true },
      });
      if (anyAdmin) {
        await prisma.securityAuditLog.create({
          data: {
            userId: anyAdmin.id,
            action: 'INVALID_SEPAY_WEBHOOK_TOKEN',
            ipAddress:
              req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
              '127.0.0.1',
            riskLevel: 'HIGH',
          },
        });
      }
      return fail(403, 'Invalid SePay webhook token.', 'INVALID_WEBHOOK_TOKEN');
    }

    const body = (await req.json()) as {
      content?: string;
      description?: string;
      transferAmount?: number;
      transferType?: string;
    };

    const text = `${body.content ?? ''} ${body.description ?? ''}`;
    const match = /\b(ORD\d{6,12})\b/i.exec(text);
    if (!match) {
      return ok({ ignored: true, reason: 'NO_ORDER_CODE_IN_CONTENT' });
    }

    const orderCode = match[1].toUpperCase();
    const order = await prisma.order.findUnique({
      where: { orderCode },
      include: { items: { include: { listing: true } } },
    });
    if (!order) {
      return ok({ ignored: true, reason: 'ORDER_NOT_FOUND' });
    }

    const transferAmount = Number(body.transferAmount ?? 0);
    if (transferAmount < order.totalAmount) {
      await prisma.securityAuditLog.create({
        data: {
          userId: order.buyerId,
          action: `UNDERPAID_SEPAY:${orderCode}:${transferAmount}`,
          ipAddress: 'sepay-webhook',
          riskLevel: 'MEDIUM',
        },
      });
      return fail(400, 'Số tiền chuyển khoản chưa đủ.', 'UNDERPAID');
    }

    const qrCheckinToken = crypto.randomBytes(12).toString('hex');
    const updated = await prisma.$transaction(async (tx) => {
      const paidOrder = await tx.order.update({
        where: { id: order.id },
        data: { status: 'PAID', qrCheckinToken },
      });

      await tx.behaviorEvent.create({
        data: {
          userId: order.buyerId,
          sessionId: `sepay_${orderCode}`,
          eventType: 'purchase',
          courseCode: order.items[0]?.listing.courseCode ?? 'GENERAL',
          utmSource: 'vietqr_sepay',
          utmCampaign: 'checkout',
          deviceType: 'mobile',
        },
      });

      return paidOrder;
    });

    return ok({ success: true, orderId: updated.id, status: updated.status });
  } catch (err) {
    return handleApiError(err);
  }
}
