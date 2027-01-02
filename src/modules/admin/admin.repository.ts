import { prisma } from '@/lib/prisma';
import {
  Prisma,
  type PrismaClient,
  type ListingStatus,
  type OrderStatus,
  type WithdrawalStatus,
} from '@prisma/client';
import { PAGE_SIZE, type AdminQuery } from './admin.schema';

export const adminRepository = {
  async analyticsData(db: PrismaClient = prisma) {
    const [orders, events, courses, points, quotaPurchases] = await Promise.all([
      db.order.findMany({
        select: {
          status: true,
          totalAmount: true,
          createdAt: true,
          meetingPointId: true,
          buyer: { select: { faculty: true } },
          seller: { select: { faculty: true } },
          items: { select: { listing: { select: { courseCode: true } } } },
          payment: { select: { method: true, status: true, amount: true } },
        },
      }),
      db.behaviorEvent.findMany({
        select: {
          createdAt: true,
          courseCode: true,
          utmSource: true,
          eventType: true,
        },
      }),
      db.course.findMany(),
      db.meetingPoint.findMany(),
      db.listingQuotaPurchase.findMany({
        where: { status: 'PAID' },
        select: { amount: true, slots: true, qrUrl: true, paidAt: true },
      }),
    ]);
    return { orders, events, courses, points, quotaPurchases };
  },
  transaction: prisma.$transaction.bind(prisma),
  async orders(q: AdminQuery) {
    const statuses = [
      'PENDING',
      'MEETUP_SET',
      'PAID',
      'DISPUTED',
      'COMPLETED',
      'REFUNDED',
      'CANCELLED',
    ];
    const where: Prisma.OrderWhereInput = {
      ...(statuses.includes(q.status)
        ? { status: q.status as OrderStatus }
        : {}),
      ...(q.q
        ? {
            OR: [
              { orderCode: { contains: q.q, mode: 'insensitive' } },
              { buyer: { fullName: { contains: q.q, mode: 'insensitive' } } },
              { seller: { fullName: { contains: q.q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      prisma.order.findMany({
        where,
        skip: (q.page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        orderBy: { createdAt: 'desc' },
        include: {
          buyer: { select: { fullName: true } },
          seller: { select: { fullName: true } },
          meetingPoint: true,
        },
      }),
      prisma.order.count({ where }),
    ]);
    return { rows, total };
  },
  order(id: string) {
    return prisma.order.findUnique({
      where: { id },
      include: {
        buyer: {
          select: { id: true, fullName: true, studentCode: true, eduEmail: true },
        },
        seller: {
          select: { id: true, fullName: true, studentCode: true, eduEmail: true },
        },
        items: { include: { listing: { include: { images: true } } } },
        payment: {
          select: {
            method: true,
            status: true,
            amount: true,
            referenceCode: true,
            paidAt: true,
          },
        },
        meetingPoint: true,
        dispute: true,
      },
    });
  },
  async listings(q: AdminQuery) {
    const statuses = ['ACTIVE', 'HIDDEN', 'RESERVED', 'SOLD'];
    const where: Prisma.ListingWhereInput = {
      ...(statuses.includes(q.status)
        ? { status: q.status as ListingStatus }
        : {}),
      ...(q.q
        ? {
            OR: [
              { title: { contains: q.q, mode: 'insensitive' } },
              { courseCode: { contains: q.q, mode: 'insensitive' } },
              { seller: { fullName: { contains: q.q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      prisma.listing.findMany({
        where,
        skip: (q.page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        orderBy: { createdAt: 'desc' },
        include: {
          seller: { select: { fullName: true, studentCode: true } },
          images: { take: 1 },
        },
      }),
      prisma.listing.count({ where }),
    ]);
    return { rows, total };
  },
  async withdrawals(q: AdminQuery) {
    const where: Prisma.WithdrawalRequestWhereInput = {
      ...(['PENDING', 'PAID', 'REJECTED'].includes(q.status)
        ? { status: q.status as WithdrawalStatus }
        : {}),
      ...(q.q
        ? {
            OR: [
              { withdrawalCode: { contains: q.q, mode: 'insensitive' } },
              { seller: { fullName: { contains: q.q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      prisma.withdrawalRequest.findMany({
        where,
        skip: (q.page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        orderBy: { createdAt: 'desc' },
        include: {
          seller: {
            select: {
              id: true,
              fullName: true,
              studentCode: true,
              sellOrders: {
                where: { status: 'DISPUTED' },
                select: { id: true, orderCode: true },
              },
            },
          },
        },
      }),
      prisma.withdrawalRequest.count({ where }),
    ]);
    return { rows, total };
  },
  async audit(q: AdminQuery) {
    const where: Prisma.SecurityAuditLogWhereInput = {
      ...(q.targetId ? { targetId: q.targetId } : {}),
      ...(q.risk ? { riskLevel: q.risk } : {}),
      ...(q.q
        ? {
            OR: [
              { action: { contains: q.q, mode: 'insensitive' } },
              { reason: { contains: q.q, mode: 'insensitive' } },
              { user: { fullName: { contains: q.q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      prisma.securityAuditLog.findMany({
        where,
        skip: (q.page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { fullName: true } } },
      }),
      prisma.securityAuditLog.count({ where }),
    ]);
    return { rows, total };
  },
  async overview(db: PrismaClient = prisma) {
    const isReadOnlyClient = db !== prisma;
    const [
      orders,
      withdrawals,
      active,
      hidden,
      users,
      alerts,
      recent,
      categories,
      allOrders,
      topCourses,
      walletAgg,
      quotaPurchases,
      vietqrOrderPayments,
      escrowVietqrOrders,
    ] = await Promise.all([
      db.order.groupBy({
        by: ['status'],
        _sum: { totalAmount: true },
        _count: true,
      }),
      db.withdrawalRequest.groupBy({
        by: ['status'],
        _sum: { amount: true },
        _count: true,
      }),
      db.listing.count({ where: { status: 'ACTIVE' } }),
      db.listing.count({ where: { status: 'HIDDEN' } }),
      db.studentUser.count({ where: { status: 'ACTIVE' } }),
      db.securityAuditLog.count({ where: { riskLevel: 'HIGH' } }),
      db.order.findMany({
        take: 6,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          orderCode: true,
          status: true,
          totalAmount: true,
          createdAt: true,
          customLocationLabel: true,
          ...(isReadOnlyClient ? {} : { guestName: true }),
          buyer: { select: { fullName: true, faculty: true } },
          meetingPoint: { select: { buildingName: true } },
        },
      }),
      db.listing.groupBy({
        by: ['category'],
        where: { status: 'ACTIVE' },
        _count: true,
      }),
      db.order.findMany({
        select: {
          createdAt: true,
          totalAmount: true,
          status: true,
          buyer: { select: { faculty: true } },
          seller: { select: { faculty: true } },
        },
      }),
      db.behaviorEvent.groupBy({
        by: ['courseCode'],
        where: { courseCode: { not: 'GENERAL' } },
        _count: true,
        orderBy: { _count: { courseCode: 'desc' } },
        take: 1,
      }),
      db.studentUser.aggregate({
        _sum: { walletBalance: true },
      }),
      db.listingQuotaPurchase.findMany({
        where: { status: 'PAID' },
        select: { amount: true, slots: true, qrUrl: true },
      }),
      db.payment.groupBy({
        by: ['status'],
        where: { method: 'VIETQR', status: { in: ['PAID', 'REFUNDED'] } },
        _sum: { amount: true },
        _count: true,
      }),
      db.order.findMany({
        where: {
          status: { in: ['PAID', 'DISPUTED'] },
          payment: { method: 'VIETQR', status: 'PAID' },
        },
        select: {
          status: true,
          payment: { select: { amount: true } },
        },
      }),
    ]);

    const pending = withdrawals.find((w) => w.status === 'PENDING') ?? {
      _sum: { amount: 0 },
      _count: 0,
    };
    const paidWithdrawals = withdrawals.find((w) => w.status === 'PAID') ?? {
      _sum: { amount: 0 },
      _count: 0,
    };
    const totalWithdrawals = withdrawals.reduce((n, w) => n + w._count, 0);

    const monthMap = new Map<
      string,
      { month: string; orders: number; amount: number }
    >();
    let crossFacultyCount = 0;

    for (const o of allOrders) {
      if (o.buyer && o.buyer.faculty !== o.seller.faculty) crossFacultyCount += 1;
      const month = o.createdAt.toISOString().slice(0, 7);
      const m = monthMap.get(month) ?? { month, orders: 0, amount: 0 };
      m.orders += 1;
      if (
        o.status === 'PAID' ||
        o.status === 'DISPUTED' ||
        o.status === 'COMPLETED'
      ) {
        m.amount += o.totalAmount;
      }
      monthMap.set(month, m);
    }

    const monthly = [...monthMap.values()].sort((a, b) =>
      a.month.localeCompare(b.month),
    );
    const latestMonth = monthly.at(-1);
    const prevMonth = monthly.at(-2);
    const momDelta =
      latestMonth && prevMonth && prevMonth.orders > 0
        ? Math.round(
            ((latestMonth.orders - prevMonth.orders) / prevMonth.orders) * 100,
          )
        : 0;

    const latestMonthKey = latestMonth?.month ?? '2026-03';
    const dayCounts: Record<number, number> = {};
    for (const o of allOrders) {
      const iso = o.createdAt.toISOString();
      if (iso.slice(0, 7) === latestMonthKey) {
        const day = Number(iso.slice(8, 10));
        dayCounts[day] = (dayCounts[day] ?? 0) + 1;
      }
    }

    const topCode = topCourses[0]?.courseCode;
    const topCourseMeta = topCode
      ? await db.course.findUnique({
          where: { courseCode: topCode },
          select: { courseCode: true, courseName: true },
        })
      : null;

    // Cashflow 1: Platform Revenue (Quota purchases via VietQR + Wallet)
    const platformRevenueVietQr = quotaPurchases
      .filter((q) => q.qrUrl !== null)
      .reduce((n, q) => n + q.amount, 0);
    const platformRevenueWallet = quotaPurchases
      .filter((q) => q.qrUrl === null)
      .reduce((n, q) => n + q.amount, 0);
    const platformRevenueTotal = platformRevenueVietQr + platformRevenueWallet;
    const quotaSlotsSold = quotaPurchases.reduce((n, q) => n + q.slots, 0);

    // Cashflow 2: Escrow & Seller Funds (real VietQR vs total GMV)
    const vietqrOrderPaid =
      vietqrOrderPayments.find((p) => p.status === 'PAID')?._sum.amount ?? 0;
    const vietqrOrderRefunded =
      vietqrOrderPayments.find((p) => p.status === 'REFUNDED')?._sum.amount ?? 0;
    const vietqrOrderGrossIn = vietqrOrderPaid + vietqrOrderRefunded;

    const escrowPaidVietqr = escrowVietqrOrders
      .filter((o) => o.status === 'PAID')
      .reduce((n, o) => n + (o.payment?.amount ?? 0), 0);
    const escrowDisputedVietqr = escrowVietqrOrders
      .filter((o) => o.status === 'DISPUTED')
      .reduce((n, o) => n + (o.payment?.amount ?? 0), 0);
    const escrowHeldVietqr = escrowPaidVietqr + escrowDisputedVietqr;

    const sellerWalletTotal = walletAgg._sum.walletBalance ?? 0;
    const withdrawalPendingAmount = pending._sum.amount ?? 0;
    const withdrawalPaidAmount = paidWithdrawals._sum.amount ?? 0;

    // Bank Reconciliation (VietQR Cash Ledger)
    const vietqrTotalGrossIn = vietqrOrderGrossIn + platformRevenueVietQr;
    const vietqrTotalOut = withdrawalPaidAmount + vietqrOrderRefunded;
    const bankNetCash = vietqrTotalGrossIn - vietqrTotalOut;
    const expectedBankObligations =
      platformRevenueTotal +
      escrowHeldVietqr +
      sellerWalletTotal +
      withdrawalPendingAmount;
    const reconciliationDiff = bankNetCash - expectedBankObligations;

    return {
      orders,
      pending,
      paidWithdrawals,
      totalWithdrawals,
      active,
      hidden,
      users,
      alerts,
      recent,
      categories,
      monthly,
      momDelta,
      latestMonthKey,
      dayCounts,
      crossFacultyPct: allOrders.length
        ? Math.round((crossFacultyCount / allOrders.length) * 100)
        : 0,
      topCourse: topCourseMeta
        ? {
            ...topCourseMeta,
            events: topCourses[0]._count,
          }
        : null,
      cashflow: {
        platformRevenueTotal,
        platformRevenueVietQr,
        platformRevenueWallet,
        quotaSlotsSold,
        vietqrOrderPaid,
        vietqrOrderRefunded,
        vietqrOrderGrossIn,
        escrowPaidVietqr,
        escrowDisputedVietqr,
        escrowHeldVietqr,
        sellerWalletTotal,
        withdrawalPendingAmount,
        withdrawalPaidAmount,
        vietqrTotalGrossIn,
        vietqrTotalOut,
        bankNetCash,
        expectedBankObligations,
        reconciliationDiff,
      },
    };
  },
};
