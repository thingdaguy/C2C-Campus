import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { hasPermission } from '@/lib/auth/rbac';
import { getSessionUser } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { signOrderPayload } from '@/lib/payment/vietqr';
import { prisma } from '@/lib/prisma';
import { getOrCreateGuestSessionId } from '@/modules/orders/guest-session';

const createOrderSchema = z.object({
  listingId: z.string().min(1),
  meetingPointId: z.string().min(1).optional(),
  meetupTime: z.string().min(1),
  meetupNote: z.string().trim().max(300).optional(),
  paymentMethod: z.enum(['VIETQR', 'DIRECT_SWAP']),
  guestName: z.string().trim().min(2).max(80).optional(),
  guestEmail: z.string().trim().email().max(120).optional(),
  guestPhone: z.string().trim().min(8).max(20).optional(),
  utmSource: z.string().trim().max(60).optional(),
  utmCampaign: z.string().trim().max(80).optional(),
});

export async function POST(req: Request) {
  try {
    const session = await getSessionUser();
    if (session && !hasPermission(session.role, 'marketplace:trade')) {
      throw new AppError(
        403,
        'Tài khoản Quản trị viên không tham gia đặt mua sản phẩm trên sàn.',
        'FORBIDDEN',
      );
    }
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
      if (!guestName || (!guestPhone && !guestEmail)) {
        throw new AppError(
          400,
          'Vui lòng nhập Họ tên và Số điện thoại (hoặc Email) để đặt hẹn khi chưa đăng nhập.',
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
        'Sản phẩm không tồn tại hoặc đang được giữ chỗ.',
        'LISTING_UNAVAILABLE',
      );
    }

    if (!session && listing.listingType !== 'SELL') {
      throw new AppError(
        401,
        'Cần đăng nhập tài khoản sinh viên .edu.vn để đặt hẹn trao đổi hoặc nhận miễn phí.',
        'AUTH_REQUIRED_FOR_NON_SALE',
      );
    }

    if (session && listing.sellerId === session.userId) {
      throw new AppError(
        400,
        'Bạn không thể tự đặt mua sản phẩm của chính mình.',
        'SELF_PURCHASE_FORBIDDEN',
      );
    }

    // Validate requested payment method against seller configuration
    if (listing.listingType === 'SELL') {
      if (paymentMethod === 'VIETQR' && !listing.allowVietqr) {
        throw new AppError(
          400,
          'Người bán chỉ hỗ trợ thanh toán trực tiếp khi gặp mặt cho tin đăng này.',
          'INVALID_PAYMENT_METHOD',
        );
      }
      if (paymentMethod === 'DIRECT_SWAP' && !listing.allowDirectPay) {
        throw new AppError(
          400,
          'Người bán chỉ hỗ trợ chuyển khoản VietQR qua sàn cho tin đăng này.',
          'INVALID_PAYMENT_METHOD',
        );
      }
    } else if (paymentMethod === 'VIETQR') {
      throw new AppError(
        400,
        'Tin trao đổi hoặc tặng miễn phí sử dụng hình thức gặp trực tiếp.',
        'INVALID_PAYMENT_METHOD',
      );
    }

    // Validate location & meeting point
    let resolvedMeetingPointId: string | null = null;
    const isCustomCampusOnly =
      listing.locationScope === 'CAMPUS_CUSTOM' &&
      listing.meetingPointIds.length === 0;
    if (listing.locationScope !== 'OUTSIDE_CAMPUS' && !isCustomCampusOnly) {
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
        listing.listingType === 'FREE_SHARE' ? 0 : listing.price;
      const paymentAmount =
        listing.listingType === 'FREE_SHARE' || paymentMethod === 'DIRECT_SWAP'
          ? 0
          : listing.price;
      const qrPayload = '';
      const signatureHash = signOrderPayload(
        orderCode,
        paymentAmount,
        paymentMethod,
      );

      try {
        const order = await prisma.$transaction(async (tx) => {
          const fresh = await tx.listing.findUnique({
            where: { id: listing.id },
            select: { status: true },
          });
          if (!fresh || fresh.status !== 'ACTIVE') {
            throw new AppError(
              409,
              'Sản phẩm vừa được người bán chốt cho một người mua khác.',
              'LISTING_UNAVAILABLE',
            );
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
              status: 'MEETUP_SET',
              meetupTime: parsedMeetupTime,
              meetupNote: meetupNote || null,
              sellerConfirmedAt: null,
              items: {
                create: [
                  {
                    listingId: listing.id,
                    quantity: 1,
                    unitPrice: listing.price,
                  },
                ],
              },
              payment: {
                create: {
                  method: paymentMethod,
                  status: 'PENDING',
                  qrPayload,
                  amount: paymentAmount,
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
            hmacSignature: null,
            vietqrUrl: null,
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
