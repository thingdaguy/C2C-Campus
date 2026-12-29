import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { getSessionUser } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { getPlatformVietQrUrl, signOrderPayload } from '@/lib/payment/vietqr';
import { prisma } from '@/lib/prisma';
import { getOrCreateGuestSessionId } from '@/modules/orders/guest-session';

const createOrderSchema = z.object({
  listingId: z.string().min(1),
  meetingPointId: z.string().min(1).optional(),
  meetupTime: z.string().min(1),
  meetupNote: z.string().trim().max(300).optional(),
  paymentMethod: z.enum([
    'VIETQR',
    'MOMO_SANDBOX',
    'CREDIT_POINTS',
    'DIRECT_SWAP',
  ]),
  guestName: z.string().trim().min(2).max(80).optional(),
  guestEmail: z.string().trim().email().max(120).optional(),
  guestPhone: z.string().trim().min(8).max(20).optional(),
  utmSource: z.string().trim().max(60).optional(),
  utmCampaign: z.string().trim().max(80).optional(),
});

export async function POST(req: Request) {
  try {
    const session = await getSessionUser();
    const body = await req.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message ?? 'Dữ liệu đặt hàng không hợp lệ.',
        'VALIDATION_ERROR',
      );
    }

    const {
      listingId,
      meetingPointId,
      meetupTime,
      meetupNote,
      paymentMethod,
      guestName,
      guestEmail,
      guestPhone,
      utmSource,
      utmCampaign,
    } = parsed.data;

    const parsedMeetupTime = new Date(meetupTime);
    if (
      Number.isNaN(parsedMeetupTime.getTime()) ||
      parsedMeetupTime.getTime() < Date.now() - 5 * 60 * 1000
    ) {
      throw new AppError(
        400,
        'Thời gian hẹn gặp không hợp lệ hoặc nằm trong quá khứ.',
        'INVALID_MEETUP_TIME',
      );
    }

    if (!session) {
      if (paymentMethod !== 'VIETQR') {
        throw new AppError(
          401,
          'Khách chưa đăng nhập chỉ có thể đặt mua bằng VietQR trả trước.',
          'GUEST_VIETQR_ONLY',
        );
      }
      if (!guestName || (!guestPhone && !guestEmail)) {
        throw new AppError(
          400,
          'Vui lòng nhập Họ tên và Số điện thoại (hoặc Email) để đặt hàng khi chưa đăng nhập.',
          'GUEST_CONTACT_REQUIRED',
        );
      }
    }

    const listing = await prisma.listing.findUnique({
      where: { id: listingId },
    });
    if (!listing || listing.status !== 'ACTIVE') {
      throw new AppError(
        404,
        'Sản phẩm không tồn tại hoặc đang được giao dịch.',
        'LISTING_UNAVAILABLE',
      );
    }

    if (session && listing.sellerId === session.userId) {
      throw new AppError(
        400,
        'Bạn không thể tự đặt mua sản phẩm của chính mình.',
        'SELF_PURCHASE_FORBIDDEN',
      );
    }

    // Validate payment method compatibility with listingType
    if (listing.listingType === 'SELL' && paymentMethod === 'DIRECT_SWAP') {
      throw new AppError(
        400,
        'Tin đăng bán không hỗ trợ phương thức đổi ngang giá 0đ.',
        'INVALID_PAYMENT_METHOD',
      );
    }
    if (listing.listingType === 'SWAP' && paymentMethod === 'VIETQR') {
      throw new AppError(
        400,
        'Tin trao đổi sử dụng hình thức Đổi trực tiếp hoặc Điểm tín nhiệm.',
        'INVALID_PAYMENT_METHOD',
      );
    }

    // Validate location & meeting point
    let resolvedMeetingPointId: string | null = null;
    if (listing.locationScope !== 'OUTSIDE_CAMPUS') {
      const candidatePointId = meetingPointId || listing.meetingPointIds[0];
      if (!candidatePointId) {
        throw new AppError(
          400,
          'Vui lòng chọn điểm hẹn trong khuôn viên trường.',
          'MISSING_MEETING_POINT',
        );
      }
      if (
        listing.meetingPointIds.length > 0 &&
        !listing.meetingPointIds.includes(candidatePointId)
      ) {
        throw new AppError(
          400,
          'Điểm hẹn không nằm trong danh sách người bán hỗ trợ.',
          'INVALID_MEETING_POINT',
        );
      }
      const mp = await prisma.meetingPoint.findUnique({
        where: { id: candidatePointId },
      });
      if (!mp || !mp.isActive) {
        throw new AppError(
          400,
          'Điểm hẹn không tồn tại hoặc tạm ngưng hoạt động.',
          'INVALID_MEETING_POINT',
        );
      }
      resolvedMeetingPointId = mp.id;
    }

    const guestSessionId = session ? null : await getOrCreateGuestSessionId();

    for (let attempt = 0; attempt < 3; attempt++) {
      const suffix = String(crypto.randomInt(1_000_000, 10_000_000));
      const orderCode = `ORD${suffix}`;
      const totalAmount =
        listing.listingType === 'FREE_SHARE' ||
        paymentMethod === 'CREDIT_POINTS' ||
        paymentMethod === 'DIRECT_SWAP'
          ? 0
          : listing.price;
      const totalPoints =
        paymentMethod === 'CREDIT_POINTS' ? listing.pointValue : 0;
      const qrPayload =
        paymentMethod === 'VIETQR'
          ? getPlatformVietQrUrl(orderCode, totalAmount)
          : `CAMPUS:${orderCode}:${paymentMethod}`;
      const signatureHash = signOrderPayload(
        orderCode,
        totalAmount,
        paymentMethod,
      );

      try {
        const order = await prisma.$transaction(async (tx) => {
          if (session) {
            // Logged-in buyer locks the listing immediately as RESERVED
            const reserved = await tx.listing.updateMany({
              where: { id: listing.id, status: 'ACTIVE' },
              data: { status: 'RESERVED' },
            });
            if (reserved.count !== 1) {
              throw new AppError(
                409,
                'Sản phẩm vừa có người khác đặt mua. Vui lòng kiểm tra lại.',
                'LISTING_UNAVAILABLE',
              );
            }
          }

          if (session && paymentMethod === 'CREDIT_POINTS') {
            const buyer = await tx.studentUser.findUniqueOrThrow({
              where: { id: session.userId },
            });
            if (buyer.creditPoints < totalPoints) {
              throw new AppError(
                400,
                'Không đủ điểm tín nhiệm để đổi sản phẩm này.',
                'INSUFFICIENT_POINTS',
              );
            }
          }

          const created = await tx.order.create({
            data: {
              orderCode,
              buyerId: session?.userId ?? null,
              guestSessionId,
              guestName: session ? null : (guestName ?? null),
              guestEmail: session ? null : (guestEmail ?? null),
              guestPhone: session ? null : (guestPhone ?? null),
              sellerId: listing.sellerId,
              meetingPointId: resolvedMeetingPointId,
              locationScope: listing.locationScope,
              customLocationLabel: listing.customLocationLabel,
              customLocationLat: listing.customLocationLat,
              customLocationLng: listing.customLocationLng,
              totalAmount,
              totalPoints,
              status: 'MEETUP_SET',
              meetupTime: parsedMeetupTime,
              meetupNote: meetupNote || null,
              items: {
                create: [
                  {
                    listingId: listing.id,
                    quantity: 1,
                    unitPrice: listing.price,
                    pointValue: listing.pointValue,
                  },
                ],
              },
              payment: {
                create: {
                  method: paymentMethod,
                  status: 'PENDING',
                  qrPayload,
                  amount: totalAmount,
                  pointsUsed: totalPoints,
                  signatureHash,
                  paidAt: null,
                },
              },
            },
            include: { items: true, payment: true, meetingPoint: true },
          });

          await tx.behaviorEvent.create({
            data: {
              userId: session?.userId ?? null,
              sessionId: guestSessionId ?? `ord_${orderCode}`,
              eventType: 'begin_checkout',
              courseCode: listing.courseCode,
              utmSource: utmSource || 'direct',
              utmCampaign: utmCampaign || 'organic',
              deviceType: 'desktop',
            },
          });

          return created;
        });

        return ok(
          {
            order,
            isGuestOrder: !session,
            hmacSignature: paymentMethod === 'VIETQR' ? null : signatureHash,
            vietqrUrl: paymentMethod === 'VIETQR' ? qrPayload : null,
            transferContent: `CAMPUS ${orderCode}`,
          },
          201,
        );
      } catch (err) {
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === 'P2002' &&
          attempt < 2
        ) {
          continue;
        }
        throw err;
      }
    }

    throw new AppError(
      409,
      'Không thể tạo mã đơn hàng duy nhất, vui lòng thử lại.',
      'ORDER_CODE_CONFLICT',
    );
  } catch (err) {
    return handleApiError(err);
  }
}
