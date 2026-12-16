import { prisma } from '@/lib/prisma';
import {
  Prisma,
  type ListingStatus,
  type OrderStatus,
  type WithdrawalStatus,
} from '@prisma/client';
import { PAGE_SIZE, type AdminQuery } from './admin.schema';

export const adminRepository = {
  async analyticsData() {
    const [orders, events, courses, points] = await Promise.all([
      prisma.order.findMany({
        select: {
          status: true,
          totalAmount: true,
          createdAt: true,
          meetingPointId: true,
          buyer: { select: { faculty: true } },
          seller: { select: { faculty: true } },
          items: { select: { listing: { select: { courseCode: true } } } },
        },
      }),
      prisma.behaviorEvent.findMany({
        select: {
          createdAt: true,
          courseCode: true,
          utmSource: true,
          eventType: true,
        },
      }),
      prisma.course.findMany(),
      prisma.meetingPoint.findMany(),
    ]);
    return { orders, events, courses, points };
  },
  transaction: prisma.$transaction.bind(prisma),
  async orders(q: AdminQuery) {
    const statuses = [
      'PENDING',
      'MEETUP_SET',
      'PAID',
      'COMPLETED',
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
          select: { fullName: true, studentCode: true, eduEmail: true },
        },
        seller: {
          select: { fullName: true, studentCode: true, eduEmail: true },
        },
        items: { include: { listing: { include: { images: true } } } },
        payment: { select: { method: true, amount: true, pointsUsed: true } },
        meetingPoint: true,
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
        include: { seller: { select: { fullName: true, studentCode: true } } },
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
  async overview() {
    const [orders, pending, active, hidden, users, alerts, recent] =
      await Promise.all([
        prisma.order.groupBy({
          by: ['status'],
          _sum: { totalAmount: true },
          _count: true,
        }),
        prisma.withdrawalRequest.aggregate({
          where: { status: 'PENDING' },
          _sum: { amount: true },
          _count: true,
        }),
        prisma.listing.count({ where: { status: 'ACTIVE' } }),
        prisma.listing.count({ where: { status: 'HIDDEN' } }),
        prisma.studentUser.count({ where: { status: 'ACTIVE' } }),
        prisma.securityAuditLog.count({ where: { riskLevel: 'HIGH' } }),
        prisma.order.findMany({
          take: 6,
          orderBy: { createdAt: 'desc' },
          include: { buyer: { select: { fullName: true } } },
        }),
      ]);
    return { orders, pending, active, hidden, users, alerts, recent };
  },
};
