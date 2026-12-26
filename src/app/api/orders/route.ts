import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { getPlatformVietQrUrl, signOrderPayload } from '@/lib/payment/vietqr';
import { prisma } from '@/lib/prisma';

const createOrderSchema = z.object({
  listingId: z.string().min(1),
  meetingPointId: z.string().min(1),
  meetupTime: z.string().min(1),
  meetupNote: z.string().trim().max(300).optional(),
  paymentMethod: z.enum([
    'VIETQR',
    'MOMO_SANDBOX',
    'CREDIT_POINTS',
    'DIRECT_SWAP',
  ]),
  utmSource: z.string().trim().max(60).optional(),
  utmCampaign: z.string().trim().max(80).optional(),
});

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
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
      utmSource,
      utmCampaign,
    } = parsed.data;
    const listing = await prisma.listing.findUnique({
      where: { id: listingId },
    });
    if (!listing || listing.status !== 'ACTIVE') {
      throw new AppError(
        404,
        'Sản phẩm không tồn tại hoặc đã được bán.',
        'LISTING_UNAVAILABLE',
      );
    }

    for (let attempt = 0; attempt < 3; attempt++) {
      const suffix = String(crypto.randomInt(1_000_000, 10_000_000));
      const orderCode = `ORD${suffix}`;
      const totalAmount =
        paymentMethod === 'CREDIT_POINTS' || paymentMethod === 'DIRECT_SWAP'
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
          if (paymentMethod === 'CREDIT_POINTS') {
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
              buyerId: session.userId,
              sellerId: listing.sellerId,
              meetingPointId,
              totalAmount,
              totalPoints,
              status: 'MEETUP_SET',
              meetupTime: new Date(meetupTime),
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
                  qrPayload,
                  amount: totalAmount,
                  pointsUsed: totalPoints,
                  signatureHash,
                },
              },
            },
            include: { items: true, payment: true, meetingPoint: true },
          });

          await tx.behaviorEvent.create({
            data: {
              userId: session.userId,
              sessionId: `ord_${orderCode}`,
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
            hmacSignature: signatureHash,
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
