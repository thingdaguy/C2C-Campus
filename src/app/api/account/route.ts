import { z } from 'zod';
import { isAdminRole } from '@/lib/auth/rbac';
import { requireAuth, requirePermission } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { prisma } from '@/lib/prisma';

const bankSchema = z.object({
  bankId: z.string().trim().min(2).max(20),
  bankAccountNo: z.string().trim().min(6).max(30),
  bankAccountName: z.string().trim().min(2).max(80),
});

export async function GET() {
  try {
    const session = await requireAuth();
    const user = await prisma.studentUser.findUniqueOrThrow({
      where: { id: session.userId },
      select: {
        id: true,
        studentCode: true,
        eduEmail: true,
        fullName: true,
        faculty: true,
        trustScore: true,
        role: true,
        freeListingQuota: true,
        walletBalance: true,
        bankId: true,
        bankAccountNo: true,
        bankAccountName: true,
      },
    });

    if (isAdminRole(user.role)) {
      return ok({
        user,
        listings: [],
        buyOrders: [],
        sellOrders: [],
        withdrawals: [],
        walletTransactions: [],
        quotaPurchases: [],
      });
    }

    const [
      listings,
      buyOrders,
      sellOrders,
      withdrawals,
      walletTransactions,
      quotaPurchases,
    ] = await Promise.all([
      prisma.listing.findMany({
        where: { sellerId: session.userId },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          slug: true,
          title: true,
          courseCode: true,
          listingType: true,
          price: true,
          status: true,
          allowVietqr: true,
          allowDirectPay: true,
          createdAt: true,
          images: {
            orderBy: { sortOrder: 'asc' },
            take: 1,
            select: { imageUrl: true },
          },
          orderItems: {
            orderBy: { order: { createdAt: 'desc' } },
            take: 12,
            select: {
              order: {
                select: {
                  id: true,
                  orderCode: true,
                  status: true,
                  totalAmount: true,
                  meetupTime: true,
                  meetupNote: true,
                  sellerConfirmedAt: true,
                  customLocationLabel: true,
                  buyerId: true,
                  guestName: true,
                  guestPhone: true,
                  guestEmail: true,
                  buyer: { select: { fullName: true, studentCode: true } },
                  meetingPoint: { select: { buildingName: true } },
                  payment: { select: { method: true, status: true, qrPayload: true } },
                },
              },
            },
          },
        },
      }),
      prisma.order.findMany({
        where: { buyerId: session.userId },
        orderBy: { createdAt: 'desc' },
        include: {
          meetingPoint: true,
          seller: { select: { id: true, fullName: true, studentCode: true } },
          items: {
            include: {
              listing: {
                select: {
                  id: true,
                  title: true,
                  slug: true,
                  images: {
                    orderBy: { sortOrder: 'asc' },
                    take: 1,
                    select: { imageUrl: true },
                  },
                },
              },
            },
          },
          payment: { select: { method: true, status: true, qrPayload: true } },
          dispute: true,
          reviews: {
            where: { reviewerId: session.userId },
            select: { id: true, rating: true },
          },
        },
      }),
      prisma.order.findMany({
        where: { sellerId: session.userId },
        orderBy: { createdAt: 'desc' },
        include: {
          meetingPoint: true,
          buyer: { select: { id: true, fullName: true, studentCode: true } },
          items: {
            include: {
              listing: {
                select: {
                  id: true,
                  title: true,
                  slug: true,
                  images: {
                    orderBy: { sortOrder: 'asc' },
                    take: 1,
                    select: { imageUrl: true },
                  },
                },
              },
            },
          },
          payment: { select: { method: true, status: true, qrPayload: true } },
          dispute: true,
        },
      }),
      prisma.withdrawalRequest.findMany({
        where: { sellerId: session.userId },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.walletTransaction.findMany({
        where: { userId: session.userId },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
      prisma.listingQuotaPurchase.findMany({
        where: { userId: session.userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);

    return ok({
      user,
      listings,
      buyOrders,
      sellOrders,
      withdrawals,
      walletTransactions,
      quotaPurchases,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await requirePermission(
      'marketplace:trade',
      req.headers.get('x-forwarded-for')?.split(',')[0] || '127.0.0.1',
      'Quản trị viên không thiết lập tài khoản ngân hàng người bán.',
    );
    const body = await req.json();
    const parsed = bankSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message ?? 'Thông tin ngân hàng không hợp lệ.',
        'VALIDATION_ERROR',
      );
    }

    const updated = await prisma.studentUser.update({
      where: { id: session.userId },
      data: {
        bankId: parsed.data.bankId.toUpperCase(),
        bankAccountNo: parsed.data.bankAccountNo,
        bankAccountName: parsed.data.bankAccountName.toUpperCase(),
      },
      select: {
        bankId: true,
        bankAccountNo: true,
        bankAccountName: true,
      },
    });

    return ok({ bank: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
