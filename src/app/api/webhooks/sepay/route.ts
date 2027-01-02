import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { AppError } from '@/lib/http/api-response';
import { prisma } from '@/lib/prisma';
import {
  isAllowedReceivingAccount,
  maskAccountLast4,
  parseSepayPayload,
  verifySepayRequest,
} from '@/lib/payment/sepay-webhook';
import { transitionOrder } from '@/modules/orders/order-state-machine';

interface WebhookOutcome {
  status: 'processed' | 'unmatched';
  verdictSuccess: boolean;
  reason: string | null;
  orderId: string | null;
  orderCode: string | null;
}

async function logAuthFailure(ipAddress: string, reason: string) {
  try {
    await prisma.securityAuditLog.create({
      data: {
        userId: null,
        action: `INVALID_SEPAY_WEBHOOK:${reason}`,
        ipAddress,
        riskLevel: 'HIGH',
      },
    });
  } catch {
    // Non-blocking audit log on auth rejection
  }
}

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const auth = verifySepayRequest(req.headers, rawBody);

    if (!auth.valid) {
      const ip =
        req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
      await logAuthFailure(ip, auth.reason ?? 'UNAUTHORIZED');
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 },
      );
    }

    const payload = parseSepayPayload(rawBody);
    if (!payload) {
      return NextResponse.json(
        { success: false, message: 'Invalid webhook payload' },
        { status: 400 },
      );
    }

    // Deduplicate by provider's stable `id` using insert-ignore before processing.
    const inserted = await prisma.sepayWebhookEvent.createMany({
      data: [
        {
          sepayId: payload.id,
          gateway: payload.gateway,
          transactionDate: payload.transactionDate,
          accountNumber: payload.accountNumber,
          subAccount: payload.subAccount,
          code: payload.code,
          transferType: payload.transferType,
          transferAmount: payload.transferAmount,
          referenceCode: payload.referenceCode,
          orderCode: payload.code,
          status: 'received',
          verdictSuccess: false,
          rawPayload: payload.rawObject as Prisma.InputJsonValue,
        },
      ],
      skipDuplicates: true,
    });

    if (inserted.count === 0) {
      const existing = await prisma.sepayWebhookEvent.findUnique({
        where: { sepayId: payload.id },
        select: {
          verdictSuccess: true,
          status: true,
          reason: true,
          orderId: true,
        },
      });
      return NextResponse.json(
        {
          success: existing?.verdictSuccess ?? false,
          duplicate: true,
          status: existing?.status ?? 'received',
          reason: existing?.reason ?? null,
          orderId: existing?.orderId ?? null,
        },
        { status: 200 },
      );
    }

    const outcome = await prisma.$transaction(async (tx): Promise<WebhookOutcome> => {
      const saveOutcome = async (next: WebhookOutcome): Promise<WebhookOutcome> => {
        await tx.sepayWebhookEvent.update({
          where: { sepayId: payload.id },
          data: {
            status: next.status,
            verdictSuccess: next.verdictSuccess,
            reason: next.reason,
            orderId: next.orderId,
            orderCode: next.orderCode ?? payload.code,
          },
        });
        return next;
      };

      if (payload.transferType !== 'in') {
        return saveOutcome({
          status: 'unmatched',
          verdictSuccess: false,
          reason: 'NON_INBOUND_TRANSFER',
          orderId: null,
          orderCode: payload.code,
        });
      }

      if (!isAllowedReceivingAccount(payload.accountNumber, payload.subAccount)) {
        console.warn('[sepay-webhook] unexpected receiving account', {
          sepayId: payload.id,
          account: maskAccountLast4(payload.subAccount ?? payload.accountNumber),
        });
        return saveOutcome({
          status: 'unmatched',
          verdictSuccess: false,
          reason: 'UNEXPECTED_ACCOUNT',
          orderId: null,
          orderCode: payload.code,
        });
      }

      if (!payload.code || payload.transferAmount <= 0) {
        return saveOutcome({
          status: 'unmatched',
          verdictSuccess: false,
          reason: 'MISSING_PAYMENT_CODE',
          orderId: null,
          orderCode: payload.code,
        });
      }

      // Check listing quota top-up purchases (code prefix QUOTA...)
      if (payload.code.startsWith('QUOTA')) {
        const quotaOrder = await tx.listingQuotaPurchase.findFirst({
          where: {
            purchaseCode: { equals: payload.code, mode: 'insensitive' },
          },
        });
        if (!quotaOrder) {
          return saveOutcome({
            status: 'unmatched',
            verdictSuccess: false,
            reason: 'QUOTA_ORDER_NOT_FOUND',
            orderId: null,
            orderCode: payload.code,
          });
        }
        if (quotaOrder.status === 'PAID') {
          return saveOutcome({
            status: 'unmatched',
            verdictSuccess: false,
            reason: 'QUOTA_ALREADY_PAID',
            orderId: null,
            orderCode: quotaOrder.purchaseCode,
          });
        }
        if (payload.transferAmount !== quotaOrder.amount) {
          return saveOutcome({
            status: 'unmatched',
            verdictSuccess: false,
            reason: 'AMOUNT_MISMATCH',
            orderId: null,
            orderCode: quotaOrder.purchaseCode,
          });
        }

        const updatedQuota = await tx.listingQuotaPurchase.updateMany({
          where: { id: quotaOrder.id, status: 'PENDING' },
          data: {
            status: 'PAID',
            referenceCode: payload.referenceCode,
            paidAt: payload.transactionDate ?? new Date(),
          },
        });
        if (updatedQuota.count === 1) {
          await tx.studentUser.update({
            where: { id: quotaOrder.userId },
            data: { freeListingQuota: { increment: quotaOrder.slots } },
          });
        }
        return saveOutcome({
          status: 'processed',
          verdictSuccess: true,
          reason: null,
          orderId: null,
          orderCode: quotaOrder.purchaseCode,
        });
      }

      const order = await tx.order.findFirst({
        where: { orderCode: { equals: payload.code, mode: 'insensitive' } },
        include: {
          payment: { select: { method: true } },
          items: { include: { listing: { select: { courseCode: true } } } },
        },
      });

      if (!order) {
        return saveOutcome({
          status: 'unmatched',
          verdictSuccess: false,
          reason: 'ORDER_NOT_FOUND',
          orderId: null,
          orderCode: payload.code,
        });
      }

      if (order.status === 'CANCELLED' || order.status === 'REFUNDED') {
        return saveOutcome({
          status: 'unmatched',
          verdictSuccess: false,
          reason: 'ORDER_CANCELLED',
          orderId: order.id,
          orderCode: order.orderCode,
        });
      }

      if (!order.sellerConfirmedAt || order.payment?.method !== 'VIETQR') {
        return saveOutcome({
          status: 'unmatched',
          verdictSuccess: false,
          reason: 'ORDER_NOT_CONFIRMED_FOR_QR',
          orderId: order.id,
          orderCode: order.orderCode,
        });
      }

      if (
        order.status === 'PAID' ||
        order.status === 'DISPUTED' ||
        order.status === 'COMPLETED'
      ) {
        return saveOutcome({
          status: 'unmatched',
          verdictSuccess: false,
          reason: 'ORDER_ALREADY_PAID',
          orderId: order.id,
          orderCode: order.orderCode,
        });
      }

      if (payload.transferAmount !== order.totalAmount) {
        await tx.securityAuditLog.create({
          data: {
            userId: order.buyerId ?? order.sellerId,
            action: `AMOUNT_MISMATCH_SEPAY:${order.orderCode}:${payload.transferAmount}`,
            targetType: 'ORDER',
            targetId: order.id,
            ipAddress: 'sepay-webhook',
            riskLevel: 'MEDIUM',
          },
        });
        return saveOutcome({
          status: 'unmatched',
          verdictSuccess: false,
          reason: 'AMOUNT_MISMATCH',
          orderId: order.id,
          orderCode: order.orderCode,
        });
      }

      let paidOrder;
      try {
        paidOrder = await transitionOrder(tx, {
          orderId: order.id,
          toStatus: 'PAID',
          actorRole: 'SEPAY_WEBHOOK',
          referenceCode: payload.referenceCode,
          paidAt: payload.transactionDate ?? new Date(),
          ipAddress: 'sepay-webhook',
        });
      } catch (err) {
        if (
          err instanceof AppError &&
          (err.code === 'STATE_CONFLICT' ||
            err.code === 'INVALID_STATE_TRANSITION')
        ) {
          return saveOutcome({
            status: 'unmatched',
            verdictSuccess: false,
            reason: 'CONCURRENT_STATE_CHANGED',
            orderId: order.id,
            orderCode: order.orderCode,
          });
        }
        throw err;
      }

      await tx.behaviorEvent.create({
        data: {
          userId: order.buyerId,
          sessionId: order.guestSessionId ?? `sepay_${order.orderCode}`,
          eventType: 'purchase',
          courseCode: order.items[0]?.listing.courseCode ?? 'GENERAL',
          utmSource: 'vietqr_sepay',
          utmCampaign: 'checkout',
          deviceType: 'mobile',
        },
      });

      return saveOutcome({
        status: 'processed',
        verdictSuccess: true,
        reason:
          paidOrder.status === 'DISPUTED' ? 'CONCURRENT_PAYMENT_CONFLICT' : null,
        orderId: order.id,
        orderCode: order.orderCode,
      });
    });

    return NextResponse.json(
      {
        success: outcome.verdictSuccess,
        status: outcome.status,
        reason: outcome.reason,
        orderId: outcome.orderId,
      },
      { status: 200 },
    );
  } catch (err) {
    console.error('[sepay-webhook] unexpected processing failure', {
      error: err instanceof Error ? err.name : 'UnknownError',
    });
    return NextResponse.json(
      { success: false, message: 'Internal processing error' },
      { status: 500 },
    );
  }
}
