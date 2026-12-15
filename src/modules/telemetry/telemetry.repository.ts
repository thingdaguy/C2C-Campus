import { prisma } from '@/lib/prisma';
import type { SecurityAuditLog } from '@/types/telemetry';
import type {
  DashboardSummary,
  FacultyExchangeLink,
  MeetingPointSuccessRate,
  TelemetryRepository,
  WeeklyCourseDemandCell,
} from './telemetry.schema';

function extractSemesterWeek(eventType: string, createdAt: Date): number {
  const match = /^W(\d+)_/i.exec(eventType);
  if (match) return Number.parseInt(match[1], 10);
  const startOfYear = new Date(Date.UTC(createdAt.getUTCFullYear(), 0, 1));
  const dayOfYear =
    Math.floor((createdAt.getTime() - startOfYear.getTime()) / 86_400_000) + 1;
  return Math.max(1, Math.ceil(dayOfYear / 7));
}

export class PrismaTelemetryRepository implements TelemetryRepository {
  async getDashboardSummary(): Promise<DashboardSummary> {
    const [listings, orders, users, behaviorEvents, auditLogs] =
      await Promise.all([
        prisma.listing.findMany({ select: { status: true } }),
        prisma.order.findMany({
          select: {
            buyerId: true,
            sellerId: true,
            meetingPointId: true,
            totalAmount: true,
            totalPoints: true,
            status: true,
          },
        }),
        prisma.studentUser.findMany({
          select: { id: true, faculty: true, status: true },
        }),
        prisma.behaviorEvent.findMany({
          select: { eventType: true, courseCode: true, createdAt: true },
        }),
        prisma.securityAuditLog.findMany({ orderBy: { createdAt: 'desc' } }),
      ]);

    const userById = new Map(users.map((user) => [user.id, user]));

    const activeListings = listings.filter((l) => l.status === 'ACTIVE').length;
    const completedOrders = orders.filter(
      (o) => o.status === 'COMPLETED',
    ).length;
    const totalGmv = orders
      .filter((o) => o.status !== 'CANCELLED')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const totalPointsExchanged = orders
      .filter((o) => o.status !== 'CANCELLED')
      .reduce((sum, o) => sum + o.totalPoints, 0);
    const activeUsers = users.filter((u) => u.status === 'ACTIVE').length;
    const highRiskAlerts = auditLogs.filter(
      (l) => l.riskLevel === 'HIGH',
    ).length;

    const demandMap = new Map<string, WeeklyCourseDemandCell>();
    for (const event of behaviorEvents) {
      const week = extractSemesterWeek(event.eventType, event.createdAt);
      const key = `${event.courseCode}::${week}`;
      const existing = demandMap.get(key);
      if (existing) {
        existing.eventCount += 1;
      } else {
        demandMap.set(key, {
          courseCode: event.courseCode,
          week,
          eventCount: 1,
        });
      }
    }

    const facultyLinkMap = new Map<string, FacultyExchangeLink>();
    const meetingPointMap = new Map<
      string,
      { total: number; completed: number; cancelled: number }
    >();

    for (const order of orders) {
      const buyerFaculty = userById.get(order.buyerId)?.faculty ?? 'Unknown';
      const sellerFaculty = userById.get(order.sellerId)?.faculty ?? 'Unknown';
      const linkKey = `${buyerFaculty}::${sellerFaculty}`;
      const existingLink = facultyLinkMap.get(linkKey);
      if (existingLink) {
        existingLink.orderCount += 1;
        existingLink.totalAmount += order.totalAmount;
      } else {
        facultyLinkMap.set(linkKey, {
          sourceFaculty: buyerFaculty,
          targetFaculty: sellerFaculty,
          orderCount: 1,
          totalAmount: order.totalAmount,
        });
      }

      const mpStats = meetingPointMap.get(order.meetingPointId) ?? {
        total: 0,
        completed: 0,
        cancelled: 0,
      };
      mpStats.total += 1;
      if (order.status === 'COMPLETED') mpStats.completed += 1;
      else if (order.status === 'CANCELLED') mpStats.cancelled += 1;
      meetingPointMap.set(order.meetingPointId, mpStats);
    }

    const meetingPointSuccessRates: MeetingPointSuccessRate[] = Array.from(
      meetingPointMap.entries(),
    ).map(([meetingPointId, stats]) => ({
      meetingPointId,
      totalOrders: stats.total,
      completedOrders: stats.completed,
      cancelledOrders: stats.cancelled,
      successRate:
        stats.total > 0
          ? Math.round((stats.completed / stats.total) * 1000) / 10
          : 0,
    }));

    const securityAuditLogs: SecurityAuditLog[] = auditLogs.map((log) => ({
      id: log.id,
      userId: log.userId,
      action: log.action,
      ipAddress: log.ipAddress,
      riskLevel: log.riskLevel,
      createdAt: log.createdAt.toISOString(),
    }));

    return {
      kpis: {
        totalListings: listings.length,
        activeListings,
        totalOrders: orders.length,
        completedOrders,
        totalGmv,
        totalPointsExchanged,
        totalUsers: users.length,
        activeUsers,
        totalEvents: behaviorEvents.length,
        highRiskAlerts,
      },
      weeklyCourseDemand: Array.from(demandMap.values()).sort(
        (a, b) => a.week - b.week || a.courseCode.localeCompare(b.courseCode),
      ),
      facultyExchangeLinks: Array.from(facultyLinkMap.values()),
      meetingPointSuccessRates,
      securityAuditLogs,
    };
  }
}
