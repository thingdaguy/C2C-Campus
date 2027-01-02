import { z } from 'zod';
import { requireAuth } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { getPlatformVietQrUrl, signOrderPayload } from '@/lib/payment/vietqr';
import { prisma } from '@/lib/prisma';

type Params = Promise<{ id: string }>;

const acceptSchema = z.object({
  mode: z.enum(['DIRECT', 'VIETQR']),
});

export async function POST(req: Request, { params }: { params: Params }) {
  try {
    const session = await requireAuth();
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const parsed = acceptSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        400,
        'Vui lòng chọn hình thức chốt (DIRECT hoặc VIETQR).',
        'VALIDATION_ERROR',
      );
    }

    const { mode } = parsed.data;
    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id },
        include: {
          items: { include: { listing: true } },
          payment: true,
          meetingPoint: true,
        },
      });

      if (!order) {
        throw new AppError(404, 'Không tìm thấy đơn hàng.', 'ORDER_NOT_FOUND');
      }

      if (order.sellerId !== session.userId) {
        throw new AppError(
          403,
          'Chỉ người bán của sản phẩm mới có quyền duyệt đơn này.',
          'FORBIDDEN',
        );
      }

      if (order.status !== 'MEETUP_SET') {
        throw new AppError(
          409,
          'Chỉ có thể duyệt đơn đang ở trạng thái chờ hẹn / chờ xử lý.',
          'INVALID_STATE_TRANSITION',
        );
      }

      const listing = order.items[0]?.listing;
      if (!listing) {
        throw new AppError(404, 'Không tìm thấy tin đăng của đơn.', 'LISTING_NOT_FOUND');
      }

      if (mode === 'DIRECT' && listing.listingType === 'SELL' && !listing.allowDirectPay) {
        throw new AppError(
          400,
          'Tin đăng này chưa bật hình thức thanh toán trực tiếp khi gặp mặt.',
          'DIRECT_PAY_DISABLED',
        );
      }

      if (mode === 'VIETQR') {
        if (listing.listingType !== 'SELL' || listing.price <= 0) {
          throw new AppError(
            400,
            'Chỉ tin bán có giá > 0đ mới hỗ trợ tạo mã VietQR.',
            'VIETQR_ONLY_FOR_SALE',
          );
        }
        if (!listing.allowVietqr) {
          throw new AppError(
            400,
            'Tin đăng này chưa bật hình thức thanh toán VietQR qua sàn.',
            'VIETQR_DISABLED',
          );
        }
      }

      // Lock listing RESERVED for this chosen buyer unless already reserved for THIS exact order
      const alreadyAcceptedForThisOrder =
        order.sellerConfirmedAt !== null && listing.status === 'RESERVED';

      if (!alreadyAcceptedForThisOrder) {
        const locked = await tx.listing.updateMany({
          where: { id: listing.id, status: 'ACTIVE' },
          data: { status: 'RESERVED' },
        });
        if (locked.count !== 1) {
          throw new AppError(
            409,
            'Tin đăng hiện không còn khả dụng để chốt cho đơn này.',
            'LISTING_UNAVAILABLE',
          );
        }
      }

      // Cancel all other unconfirmed pending/meetup requests for the same listing
      await tx.order.updateMany({
        where: {
          id: { not: order.id },
          status: { in: ['MEETUP_SET', 'PENDING'] },
          items: { some: { listingId: listing.id } },
        },
        data: { status: 'CANCELLED' },
      });

      const method = mode === 'VIETQR' ? 'VIETQR' : 'DIRECT_SWAP';
      const totalAmount = listing.listingType === 'FREE_SHARE' ? 0 : listing.price;
      const paymentAmount = mode === 'VIETQR' ? listing.price : 0;
      const qrPayload =
        mode === 'VIETQR'
          ? getPlatformVietQrUrl(order.orderCode, paymentAmount)
          : `CAMPUS:${order.orderCode}:DIRECT_SWAP`;
      const signatureHash = signOrderPayload(order.orderCode, paymentAmount, method);

      if (order.payment) {
        await tx.payment.update({
          where: { orderId: order.id },
          data: {
            method,
            status: 'PENDING',
            qrPayload,
            amount: paymentAmount,
            signatureHash,
            paidAt: null,
          },
        });
      } else {
        await tx.payment.create({
          data: {
            orderId: order.id,
            method,
            status: 'PENDING',
            qrPayload,
            amount: paymentAmount,
            signatureHash,
            paidAt: null,
          },
        });
      }

      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: {
          totalAmount,
          sellerConfirmedAt: order.sellerConfirmedAt ?? now,
        },
        include: {
          items: { include: { listing: true } },
          payment: true,
          meetingPoint: true,
        },
      });

      // Notify registered buyer automatically in listing chat thread
      if (order.buyerId) {
        const locationLabel =
          order.customLocationLabel ??
          order.meetingPoint?.buildingName ??
          'Trường ĐH SPKT TP.HCM';
        const meetupLabel = new Intl.DateTimeFormat('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          day: '2-digit',
          month: '2-digit',
          timeZone: 'Asia/Ho_Chi_Minh',
        }).format(order.meetupTime);

        const content =
          mode === 'VIETQR'
            ? `Mình đã duyệt đơn ${order.orderCode} và tạo mã VietQR ${paymentAmount.toLocaleString('vi-VN')} đ. Bạn mở Tài khoản → Giao dịch (hoặc bấm nút Thanh toán VietQR ở trên) để quét mã chuyển khoản nhé (Nội dung: CAMPUS ${order.orderCode}).`
            : `Mình đã chốt gặp trực tiếp cho đơn ${order.orderCode} tại ${locationLabel} lúc ${meetupLabel}. Hẹn gặp bạn đúng giờ nhé!`;

        const existingThread = await tx.chatThread.findUnique({
          where: {
            listingId_buyerId: {
              listingId: listing.id,
              buyerId: order.buyerId,
            },
          },
          select: { id: true, orderId: true },
        });

        const thread = existingThread
          ? await tx.chatThread.update({
              where: { id: existingThread.id },
              data: {
                lastMessageAt: now,
                ...(existingThread.orderId ? {} : { orderId: order.id }),
              },
            })
          : await tx.chatThread.create({
              data: {
                type: 'LISTING',
                listingId: listing.id,
                orderId: order.id,
                buyerId: order.buyerId,
                sellerId: order.sellerId,
                lastMessageAt: now,
              },
            });

        await tx.chatMessage.create({
          data: {
            threadId: thread.id,
            senderId: session.userId,
            content,
          },
        });
      }

      return {
        order: updatedOrder,
        vietqrUrl: mode === 'VIETQR' ? qrPayload : null,
        transferContent: `CAMPUS ${order.orderCode}`,
      };
    });

    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
