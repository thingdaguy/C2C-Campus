import crypto from 'node:crypto';
import type { OrderStatus, Prisma } from '@prisma/client';
import { DISPUTE_WINDOW_HOURS } from '@/config/campus.config';
import { AppError } from '@/lib/http/api-response';

export type OrderActorRole =
  | 'BUYER'
  | 'SELLER'
  | 'ADMIN'
  | 'SEPAY_WEBHOOK'
  | 'SYSTEM';

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['MEETUP_SET', 'PAID', 'CANCELLED'],
  MEETUP_SET: ['PAID', 'COMPLETED', 'CANCELLED'],
  PAID: ['COMPLETED', 'DISPUTED', 'REFUNDED'],
  DISPUTED: ['COMPLETED', 'REFUNDED'],
  COMPLETED: [],
  REFUNDED: [],
  CANCELLED: [],
};

export interface TransitionOrderParams {
  orderId: string;
  toStatus: OrderStatus;
  actorRole: OrderActorRole;
  actorId?: string | null;
  reason?: string;
  referenceCode?: string | null;
  paidAt?: Date | null;
  listingResolutionStatus?: 'ACTIVE' | 'HIDDEN';
  disputePayload?: {
    reason: string;
    description: string;
    evidenceUrl?: string | null;
  };
  ipAddress?: string;
}

export async function transitionOrder(
  tx: Prisma.TransactionClient,
  params: TransitionOrderParams,
) {
  const order = await tx.order.findUnique({
    where: { id: params.orderId },
    include: {
      items: { include: { listing: true } },
      payment: true,
      dispute: true,
    },
  });

  if (!order) {
    throw new AppError(404, 'Không tìm thấy đơn hàng.', 'ORDER_NOT_FOUND');
  }

  const allowed = ALLOWED_ORDER_TRANSITIONS[order.status] ?? [];
  if (!allowed.includes(params.toStatus)) {
    throw new AppError(
      409,
      `Không thể chuyển đơn hàng từ trạng thái ${order.status} sang ${params.toStatus}.`,
      'INVALID_STATE_TRANSITION',
    );
  }

  const listingIds = order.items.map((item) => item.listingId);
  const now = new Date();
  let effectiveTargetStatus: OrderStatus = params.toStatus;
  let qrCheckinToken = order.qrCheckinToken;
  let completedAt = order.completedAt;

  // 1. Validate actor permissions and preconditions BEFORE mutating any rows.
  if (params.toStatus === 'PAID') {
    const method = order.payment?.method;
    if (
      method === 'VIETQR' &&
      params.actorRole !== 'SEPAY_WEBHOOK' &&
      params.actorRole !== 'ADMIN'
    ) {
      throw new AppError(
        403,
        'Đơn VietQR chỉ được xác nhận sau khi hệ thống nhận tiền thật qua SePay.',
        'VIETQR_REQUIRES_WEBHOOK',
      );
    }

    if (
      params.actorRole === 'SEPAY_WEBHOOK' &&
      (method !== 'VIETQR' || !order.sellerConfirmedAt)
    ) {
      throw new AppError(
        409,
        'Đơn hàng chưa được người bán xác nhận tạo mã VietQR.',
        'ORDER_NOT_CONFIRMED_FOR_QR',
      );
    }

    if (params.actorRole === 'BUYER') {
      if (!order.buyerId || order.buyerId !== params.actorId) {
        throw new AppError(
          403,
          'Chỉ người mua của đơn hàng mới có thể xác nhận.',
          'FORBIDDEN',
        );
      }
    }
    qrCheckinToken = qrCheckinToken ?? crypto.randomBytes(12).toString('hex');
  } else if (params.toStatus === 'CANCELLED') {
    if (params.actorRole === 'BUYER') {
      if (!order.buyerId || order.buyerId !== params.actorId) {
        throw new AppError(
          403,
          'Bạn không có quyền hủy đơn hàng này.',
          'FORBIDDEN',
        );
      }
    } else if (params.actorRole === 'SELLER') {
      if (order.sellerId !== params.actorId) {
        throw new AppError(
          403,
          'Bạn không có quyền thao tác đơn hàng này.',
          'FORBIDDEN',
        );
      }
      if (order.status !== 'MEETUP_SET' && order.status !== 'PENDING') {
        throw new AppError(
          409,
          'Chỉ có thể hủy hoặc mở lại tin trước khi người mua hoàn tất thanh toán VietQR.',
          'CANNOT_CANCEL_PAID_ORDER',
        );
      }
    } else if (params.actorRole !== 'ADMIN' && params.actorRole !== 'SYSTEM') {
      throw new AppError(403, 'Không có quyền hủy đơn hàng.', 'FORBIDDEN');
    }
  } else if (params.toStatus === 'DISPUTED') {
    if (
      params.actorRole !== 'BUYER' ||
      !order.buyerId ||
      order.buyerId !== params.actorId
    ) {
      throw new AppError(
        403,
        'Bạn cần đăng nhập đúng tài khoản người mua để gửi khiếu nại.',
        'FORBIDDEN',
      );
    }
    if (!params.disputePayload) {
      throw new AppError(400, 'Thiếu nội dung khiếu nại.', 'VALIDATION_ERROR');
    }
    const deadlineMs =
      order.meetupTime.getTime() + DISPUTE_WINDOW_HOURS * 60 * 60 * 1000;
    if (now.getTime() > deadlineMs) {
      throw new AppError(
        400,
        'Đã quá thời hạn 3 ngày khiếu nại kể từ thời điểm hẹn gặp.',
        'DISPUTE_WINDOW_EXPIRED',
      );
    }
    if (order.dispute) {
      throw new AppError(
        409,
        'Đơn hàng này đã có yêu cầu khiếu nại trước đó.',
        'DISPUTE_EXISTS',
      );
    }
  } else if (params.toStatus === 'COMPLETED') {
    const isDirectOrder = order.payment?.method === 'DIRECT_SWAP';

    if (params.actorRole === 'BUYER') {
      if (!order.buyerId || order.buyerId !== params.actorId) {
        throw new AppError(
          403,
          'Bạn cần đăng nhập đúng tài khoản người mua để xác nhận nhận hàng.',
          'FORBIDDEN',
        );
      }
      if (order.status === 'MEETUP_SET') {
        if (!isDirectOrder || !order.sellerConfirmedAt) {
          throw new AppError(
            409,
            'Đơn hàng cần được người bán chốt và thanh toán xong trước khi hoàn tất.',
            'ORDER_NOT_PAID',
          );
        }
      } else if (order.status !== 'PAID') {
        throw new AppError(
          409,
          'Chỉ đơn đã thanh toán hoặc đã chốt giao trực tiếp mới có thể xác nhận nhận hàng.',
          'ORDER_NOT_PAID',
        );
      }
    } else if (params.actorRole === 'SELLER') {
      if (order.sellerId !== params.actorId) {
        throw new AppError(
          403,
          'Bạn không có quyền xác nhận đơn hàng này.',
          'FORBIDDEN',
        );
      }
      if (!isDirectOrder || !order.sellerConfirmedAt) {
        throw new AppError(
          403,
          'Đơn VietQR chỉ hoàn tất khi người mua bấm Đã nhận hàng hoặc Admin xử lý sau 3 ngày.',
          'SELLER_CANNOT_COMPLETE_VIETQR',
        );
      }
      if (order.status !== 'MEETUP_SET' && order.status !== 'PAID') {
        throw new AppError(
          409,
          'Đơn hàng không ở trạng thái có thể hoàn tất.',
          'INVALID_STATE_TRANSITION',
        );
      }
    } else if (params.actorRole === 'ADMIN') {
      if (order.status === 'PAID') {
        const deadlineMs =
          order.meetupTime.getTime() + DISPUTE_WINDOW_HOURS * 60 * 60 * 1000;
        if (now.getTime() < deadlineMs) {
          throw new AppError(
            409,
            'Chưa hết thời hạn 3 ngày bảo vệ người mua kể từ giờ hẹn.',
            'DISPUTE_WINDOW_ACTIVE',
          );
        }
      }
    } else {
      throw new AppError(403, 'Không có quyền hoàn tất đơn hàng.', 'FORBIDDEN');
    }
    completedAt = now;
  } else if (params.toStatus === 'REFUNDED') {
    if (params.actorRole !== 'ADMIN') {
      throw new AppError(
        403,
        'Chỉ Quản trị viên mới có quyền hoàn tiền đơn hàng.',
        'FORBIDDEN',
      );
    }
  }

  // 2. Acquire atomic optimistic row lock on Order BEFORE running side-effects.
  const locked = await tx.order.updateMany({
    where: { id: order.id, status: order.status },
    data: {
      status: params.toStatus,
      qrCheckinToken,
      completedAt,
    },
  });

  if (locked.count !== 1) {
    throw new AppError(
      409,
      'Trạng thái đơn hàng vừa thay đổi. Vui lòng tải lại trang.',
      'STATE_CONFLICT',
    );
  }

  // 3. Apply side-effects safely now that this transaction owns the state transition.
  if (params.toStatus === 'PAID') {
    await tx.payment.updateMany({
      where: { orderId: order.id },
      data: {
        status: 'PAID',
        referenceCode: params.referenceCode ?? order.payment?.referenceCode,
        paidAt: params.paidAt ?? now,
      },
    });

    if (listingIds.length > 0) {
      const allowedFromStatuses: Array<'ACTIVE' | 'RESERVED'> =
        order.sellerConfirmedAt ? ['ACTIVE', 'RESERVED'] : ['ACTIVE'];
      const reserved = await tx.listing.updateMany({
        where: { id: { in: listingIds }, status: { in: allowedFromStatuses } },
        data: { status: 'RESERVED' },
      });
      if (reserved.count < listingIds.length) {
        effectiveTargetStatus = 'DISPUTED';
        await tx.order.update({
          where: { id: order.id },
          data: { status: 'DISPUTED' },
        });
        await tx.dispute.create({
          data: {
            orderId: order.id,
            openedById: order.sellerId,
            reason: 'CONCURRENT_PAYMENT_CONFLICT',
            description:
              'Sản phẩm đã được giao dịch bởi người mua khác trước thời điểm nhận chuyển khoản. Cần Admin hoàn tiền lại cho người mua.',
            status: 'OPEN',
          },
        });
      } else {
        await tx.order.updateMany({
          where: {
            id: { not: order.id },
            status: { in: ['MEETUP_SET', 'PENDING'] },
            items: { some: { listingId: { in: listingIds } } },
          },
          data: { status: 'CANCELLED' },
        });
      }
    }
  } else if (params.toStatus === 'CANCELLED') {
    if (listingIds.length > 0 && order.sellerConfirmedAt) {
      const otherLock = await tx.order.findFirst({
        where: {
          id: { not: order.id },
          items: { some: { listingId: { in: listingIds } } },
          OR: [
            { status: { in: ['PAID', 'DISPUTED', 'COMPLETED'] } },
            { sellerConfirmedAt: { not: null }, status: 'MEETUP_SET' },
          ],
        },
        select: { id: true },
      });
      if (!otherLock) {
        await tx.listing.updateMany({
          where: { id: { in: listingIds }, status: 'RESERVED' },
          data: { status: 'ACTIVE' },
        });
      }
    }
  } else if (params.toStatus === 'DISPUTED' && params.disputePayload && order.buyerId) {
    await tx.dispute.create({
      data: {
        orderId: order.id,
        openedById: order.buyerId,
        reason: params.disputePayload.reason,
        description: params.disputePayload.description,
        evidenceUrl: params.disputePayload.evidenceUrl ?? null,
        status: 'OPEN',
      },
    });
  } else if (params.toStatus === 'COMPLETED') {
    if (listingIds.length > 0) {
      await tx.listing.updateMany({
        where: { id: { in: listingIds } },
        data: { status: 'SOLD' },
      });
    }

    if (order.dispute) {
      await tx.dispute.update({
        where: { id: order.dispute.id },
        data: {
          status: 'RESOLVED_SELLER',
          resolvedById: params.actorId ?? null,
          resolutionNote:
            params.reason || 'Admin xác nhận giải ngân cho người bán.',
          resolvedAt: now,
        },
      });
    }

    if (
      order.payment?.method === 'VIETQR' &&
      order.payment?.status === 'PAID' &&
      order.payment.amount > 0
    ) {
      const creditAmount = order.payment.amount;
      const updatedSeller = await tx.studentUser.update({
        where: { id: order.sellerId },
        data: { walletBalance: { increment: creditAmount } },
        select: { walletBalance: true },
      });

      await tx.walletTransaction.create({
        data: {
          userId: order.sellerId,
          orderId: order.id,
          type: 'ORDER_ESCROW_RELEASE',
          amount: creditAmount,
          balanceAfter: updatedSeller.walletBalance,
          note: `Giải ngân đơn ${order.orderCode}`,
        },
      });
    }
  } else if (params.toStatus === 'REFUNDED') {
    const nextListingStatus = params.listingResolutionStatus ?? 'ACTIVE';
    if (listingIds.length > 0) {
      await tx.listing.updateMany({
        where: { id: { in: listingIds } },
        data: { status: nextListingStatus },
      });
    }

    await tx.payment.updateMany({
      where: { orderId: order.id },
      data: { status: 'REFUNDED' },
    });

    if (order.dispute) {
      await tx.dispute.update({
        where: { id: order.dispute.id },
        data: {
          status: 'RESOLVED_BUYER',
          resolvedById: params.actorId ?? null,
          resolutionNote:
            params.reason || 'Admin xác nhận hoàn tiền cho người mua.',
          resolvedAt: now,
        },
      });
    }
  }

  if (
    effectiveTargetStatus === 'DISPUTED' ||
    effectiveTargetStatus === 'REFUNDED' ||
    (effectiveTargetStatus === 'COMPLETED' && params.actorRole === 'ADMIN')
  ) {
    await tx.securityAuditLog.create({
      data: {
        userId: params.actorId ?? order.buyerId ?? order.sellerId,
        action: `ORDER_${effectiveTargetStatus}`,
        targetType: 'ORDER',
        targetId: order.id,
        reason: params.reason ?? params.disputePayload?.reason ?? null,
        beforeStatus: order.status,
        afterStatus: effectiveTargetStatus,
        ipAddress: params.ipAddress ?? '127.0.0.1',
        riskLevel: effectiveTargetStatus === 'DISPUTED' ? 'MEDIUM' : 'LOW',
      },
    });
  }

  return tx.order.findUniqueOrThrow({
    where: { id: order.id },
    include: {
      items: { include: { listing: true } },
      payment: true,
      meetingPoint: true,
      dispute: true,
    },
  });
}
