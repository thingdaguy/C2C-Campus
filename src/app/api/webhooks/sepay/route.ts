import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  isAllowedReceivingAccount,
  maskAccountLast4,
  parseSepayPayload,
  verifySepayRequest,
} from '@/lib/payment/sepay-webhook';

interface WebhookOutcome {
  status: 'processed' | 'unmatched';
  verdictSuccess: boolean;
  reason: string | null;
  orderId: string | null;
  orderCode: string | null;
}

async function logAuthFailure(ipAddress: string, reason: string) {
  try {
    const anyAdmin = await prisma.studentUser.findFirst({
      where: { role: 'ADMIN' },
      select: { id: true },
    });
    if (!anyAdmin) return;
    await prisma.securityAuditLog.create({
      data: {
        userId: anyAdmin.id,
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

      const order = await tx.order.findFirst({
        where: { orderCode: { equals: payload.code, mode: 'insensitive' } },
        include: {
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

      if (order.status === 'CANCELLED') {
        return saveOutcome({
          status: 'unmatched',
          verdictSuccess: false,
          reason: 'ORDER_CANCELLED',
          orderId: order.id,
          orderCode: order.orderCode,
        });
      }

      if (order.status === 'PAID' || order.status === 'COMPLETED') {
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
            userId: order.buyerId,
            action: `AMOUNT_MISMATCH_SEPAY:${order.orderCode}:${payload.transferAmount}`,
            targetType: 'Order',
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

      const qrCheckinToken = crypto.randomBytes(12).toString('hex');
      const transitioned = await tx.order.updateMany({
        where: {
          id: order.id,
          status: { in: ['PENDING', 'MEETUP_SET'] },
          totalAmount: payload.transferAmount,
        },
        data: {
          status: 'PAID',
          qrCheckinToken,
        },
      });

      if (transitioned.count === 0) {
        return saveOutcome({
          status: 'unmatched',
          verdictSuccess: false,
          reason: 'CONCURRENT_STATE_CHANGED',
          orderId: order.id,
          orderCode: order.orderCode,
        });
      }

      await tx.payment.updateMany({
        where: { orderId: order.id },
        data: {
          referenceCode: payload.referenceCode,
          paidAt: payload.transactionDate ?? new Date(),
        },
      });

      await tx.behaviorEvent.create({
        data: {
          userId: order.buyerId,
          sessionId: `sepay_${order.orderCode}`,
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
        reason: null,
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
