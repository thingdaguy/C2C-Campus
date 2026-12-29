import { Prisma } from '@prisma/client';
import { AppError } from '@/lib/http/api-response';
import { transitionOrder } from '@/modules/orders/order-state-machine';
import { adminRepository } from './admin.repository';
import type { AdminQuery } from './admin.schema';

type Actor = { userId: string; ip: string };
export const adminService = {
  orders: (q: AdminQuery) => adminRepository.orders(q),
  order: (id: string) => adminRepository.order(id),
  listings: (q: AdminQuery) => adminRepository.listings(q),
  withdrawals: (q: AdminQuery) => adminRepository.withdrawals(q),
  audit: (q: AdminQuery) => adminRepository.audit(q),
  overview: () => adminRepository.overview(),
  async moderate(
    id: string,
    status: 'ACTIVE' | 'HIDDEN',
    reason: string,
    actor: Actor,
  ) {
    return adminRepository.transaction(async (tx: Prisma.TransactionClient) => {
      const before = status === 'HIDDEN' ? 'ACTIVE' : 'HIDDEN';
      const result = await tx.listing.updateMany({
        where: { id, status: before },
        data: { status },
      });
      if (result.count !== 1)
        throw new AppError(
          409,
          'Tin đã thay đổi hoặc không thể kiểm duyệt ở trạng thái này. Hãy tải lại.',
          'STATE_CONFLICT',
        );
      await tx.securityAuditLog.create({
        data: {
          userId: actor.userId,
          ipAddress: actor.ip,
          riskLevel: 'LOW',
          action: status === 'HIDDEN' ? 'LISTING_HIDDEN' : 'LISTING_RESTORED',
          targetType: 'LISTING',
          targetId: id,
          reason,
          beforeStatus: before,
          afterStatus: status,
        },
      });
      return { id, status };
    });
  },
  async resolveOrder(
    id: string,
    decision: 'COMPLETED' | 'REFUNDED',
    reason: string,
    actor: Actor,
    listingStatus?: 'ACTIVE' | 'HIDDEN',
  ) {
    return adminRepository.transaction((tx: Prisma.TransactionClient) =>
      transitionOrder(tx, {
        orderId: id,
        toStatus: decision,
        actorRole: 'ADMIN',
        actorId: actor.userId,
        reason,
        listingResolutionStatus: listingStatus,
        ipAddress: actor.ip,
      }),
    );
  },
  async resolveWithdrawal(
    id: string,
    decision: 'PAID' | 'REJECTED',
    note: string,
    actor: Actor,
  ) {
    return adminRepository.transaction(async (tx: Prisma.TransactionClient) => {
      const row = await tx.withdrawalRequest.findUnique({ where: { id } });
      if (!row)
        throw new AppError(
          404,
          'Không tìm thấy yêu cầu rút tiền.',
          'NOT_FOUND',
        );

      if (decision === 'PAID') {
        const activeDisputes = await tx.order.count({
          where: {
            sellerId: row.sellerId,
            status: 'DISPUTED',
          },
        });
        if (activeDisputes > 0) {
          throw new AppError(
            409,
            `Người bán đang có ${activeDisputes} đơn hàng khiếu nại (DISPUTED) chưa xử lý, không thể duyệt rút tiền.`,
            'SELLER_HAS_DISPUTED_ORDER',
          );
        }
      }

      const now = new Date();
      const result = await tx.withdrawalRequest.updateMany({
        where: { id, status: 'PENDING' },
        data: {
          status: decision,
          processedBy: actor.userId,
          processedAt: now,
          ...(decision === 'PAID'
            ? { paidAt: now, bankRefCode: note || null }
            : { rejectionReason: note }),
        },
      });
      if (result.count !== 1)
        throw new AppError(
          409,
          'Yêu cầu đã được xử lý. Hãy tải lại danh sách.',
          'STATE_CONFLICT',
        );
      if (decision === 'REJECTED') {
        const refundedSeller = await tx.studentUser.update({
          where: { id: row.sellerId },
          data: { walletBalance: { increment: row.amount } },
          select: { walletBalance: true },
        });
        await tx.walletTransaction.create({
          data: {
            userId: row.sellerId,
            withdrawalId: row.id,
            type: 'WITHDRAWAL_REFUND',
            amount: row.amount,
            balanceAfter: refundedSeller.walletBalance,
            note: `Hoàn ví do từ chối rút ${row.withdrawalCode}`,
          },
        });
      }
      await tx.securityAuditLog.create({
        data: {
          userId: actor.userId,
          ipAddress: actor.ip,
          riskLevel: 'LOW',
          action:
            decision === 'PAID' ? 'WITHDRAWAL_PAID' : 'WITHDRAWAL_REJECTED',
          targetType: 'WITHDRAWAL',
          targetId: id,
          reason: note || 'Xác nhận đã chi thủ công',
          beforeStatus: 'PENDING',
          afterStatus: decision,
        },
      });
      return tx.withdrawalRequest.findUniqueOrThrow({ where: { id } });
    });
  },
};
