import analyticsData from '@/data/analytics.json';
import listingsData from '@/data/listings.json';
import ordersData from '@/data/orders.json';
import usersData from '@/data/users.json';
import type { Listing } from '@/types/listing';
import type { Order } from '@/types/order';
import type { BehaviorEvent, SecurityAuditLog } from '@/types/telemetry';
import type { StudentUser } from '@/types/user';
import type {
  DashboardSummary,
  FacultyExchangeLink,
  MeetingPointSuccessRate,
  TelemetryRepository,
  WeeklyCourseDemandCell,
} from './telemetry.schema';

const analytics = analyticsData as {
  behaviorEvents: BehaviorEvent[];
  securityAuditLogs: SecurityAuditLog[];
};
const orders = (ordersData as { orders: Order[] }).orders;
const listings = listingsData as Listing[];
const users = (usersData as { users: StudentUser[] }).users;

function extractSemesterWeek(event: BehaviorEvent): number {
  const match = /^W(\d+)_/i.exec(event.eventType);
  if (match) return Number.parseInt(match[1], 10);
  const date = new Date(event.createdAt);
  const startOfYear = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const dayOfYear = Math.floor((date.getTime() - startOfYear.getTime()) / 86_400_000) + 1;
  return Math.max(1, Math.ceil(dayOfYear / 7));
}

export class JsonTelemetryRepository implements TelemetryRepository {
  async getDashboardSummary(): Promise<DashboardSummary> {
    const userById = new Map(users.map((user) => [user.id, user]));

    const activeListings = listings.filter((l) => l.status === 'ACTIVE').length;
    const completedOrders = orders.filter((o) => o.status === 'COMPLETED').length;
    const totalGmv = orders
      .filter((o) => o.status !== 'CANCELLED')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const totalPointsExchanged = orders
      .filter((o) => o.status !== 'CANCELLED')
      .reduce((sum, o) => sum + o.totalPoints, 0);
    const activeUsers = users.filter((u) => u.status === 'ACTIVE').length;
    const highRiskAlerts = analytics.securityAuditLogs.filter((l) => l.riskLevel === 'HIGH').length;

    const demandMap = new Map<string, WeeklyCourseDemandCell>();
    for (const event of analytics.behaviorEvents) {
      const week = extractSemesterWeek(event);
      const key = `${event.courseCode}::${week}`;
      const existing = demandMap.get(key);
      if (existing) {
        existing.eventCount += 1;
      } else {
        demandMap.set(key, { courseCode: event.courseCode, week, eventCount: 1 });
      }
    }

    const facultyLinkMap = new Map<string, FacultyExchangeLink>();
    const meetingPointMap = new Map<string, { total: number; completed: number; cancelled: number }>();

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

      const mpStats = meetingPointMap.get(order.meetingPointId) ?? { total: 0, completed: 0, cancelled: 0 };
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
      successRate: stats.total > 0 ? Math.round((stats.completed / stats.total) * 1000) / 10 : 0,
    }));

    const securityAuditLogs = [...analytics.securityAuditLogs].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );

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
        totalEvents: analytics.behaviorEvents.length,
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
