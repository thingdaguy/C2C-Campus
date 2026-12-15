import { requireRole } from '@/lib/auth/session';
import { handleApiError, ok } from '@/lib/http/api-response';
import { prisma } from '@/lib/prisma';

export async function GET(req: Request) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';
    await requireRole(['ADMIN'], ip);

    const { searchParams } = new URL(req.url);
    const facultyFilter = searchParams.get('faculty')?.trim() || '';
    const utmFilter = searchParams.get('utmSource')?.trim() || '';
    const meetingPointFilter = searchParams.get('meetingPointId')?.trim() || '';

    const [listings, orders, users, events, auditLogs, withdrawals] = await Promise.all([
      prisma.listing.findMany({ select: { id: true, status: true, courseCode: true } }),
      prisma.order.findMany({
        where: meetingPointFilter ? { meetingPointId: meetingPointFilter } : undefined,
        select: {
          id: true,
          buyerId: true,
          sellerId: true,
          meetingPointId: true,
          totalAmount: true,
          totalPoints: true,
          status: true,
          createdAt: true,
        },
      }),
      prisma.studentUser.findMany({ select: { id: true, faculty: true, status: true } }),
      prisma.behaviorEvent.findMany({
        where: utmFilter ? { utmSource: utmFilter } : undefined,
        select: { eventType: true, courseCode: true, utmSource: true, createdAt: true },
      }),
      prisma.securityAuditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
      prisma.withdrawalRequest.findMany({
        orderBy: { createdAt: 'desc' },
        include: { seller: { select: { fullName: true, studentCode: true } } },
      }),
    ]);

    const userFacultyMap = new Map(users.map((u) => [u.id, u.faculty]));
    const filteredOrders = facultyFilter
      ? orders.filter(
          (o) =>
            userFacultyMap.get(o.buyerId) === facultyFilter ||
            userFacultyMap.get(o.sellerId) === facultyFilter,
        )
      : orders;

    const escrowHeldAmount = filteredOrders
      .filter((o) => o.status === 'PAID')
      .reduce((sum, o) => sum + o.totalAmount, 0);

    const releasedAmount = filteredOrders
      .filter((o) => o.status === 'COMPLETED')
      .reduce((sum, o) => sum + o.totalAmount, 0);

    const pendingWithdrawalsAmount = withdrawals
      .filter((w) => w.status === 'PENDING')
      .reduce((sum, w) => sum + w.amount, 0);

    const totalPointsExchanged = filteredOrders
      .filter((o) => o.status !== 'CANCELLED')
      .reduce((sum, o) => sum + o.totalPoints, 0);

    const totalGmv = filteredOrders
      .filter((o) => o.status !== 'CANCELLED')
      .reduce((sum, o) => sum + o.totalAmount, 0);

    const conversionRate = Number(
      ((filteredOrders.length / Math.max(events.length, 1)) * 100).toFixed(1)
    );

    const utmMap = new Map<string, number>();
    for (const evt of events) {
      utmMap.set(evt.utmSource, (utmMap.get(evt.utmSource) ?? 0) + 1);
    }

    return ok({
      kpis: {
        totalListings: listings.length,
        activeListings: listings.filter((l) => l.status === 'ACTIVE').length,
        totalOrders: filteredOrders.length,
        completedOrders: filteredOrders.filter((o) => o.status === 'COMPLETED').length,
        totalGmv,
        totalPointsExchanged,
        totalEvents: events.length,
        highRiskAlerts: auditLogs.filter((l) => l.riskLevel === 'HIGH').length,
      },
      finMetrics: {
        escrowHeldAmount,
        releasedAmount,
        pendingWithdrawalsAmount,
        conversionRate,
      },
      utmBreakdown: Array.from(utmMap.entries()).map(([utmSource, count]) => ({
        utmSource,
        count,
      })),
      securityAuditLogs: auditLogs,
      withdrawals,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
