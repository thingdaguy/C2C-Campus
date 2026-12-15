import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import { AdminBIPanels } from '@/components/bi/AdminBIPanels';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/prisma';
import { listingService } from '@/modules/listings/listing.service';
import { telemetryService } from '@/modules/telemetry/telemetry.service';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin BI Dashboard & Giám sát An toàn',
  description:
    'Bảng điều khiển phân tích nhu cầu môn học, mạng lưới trao đổi liên khoa, giải ngân VietQR và giám sát an toàn hệ thống Campus C2C.',
};

export default async function AdminBIDashboardPage() {
  const session = await getSessionUser();
  if (!session || session.role !== 'ADMIN') {
    redirect('/login');
  }

  const [summary, meetingPoints, withdrawals, orders] = await Promise.all([
    telemetryService.getDashboardSummary(),
    listingService.getMeetingPoints(),
    prisma.withdrawalRequest.findMany({
      orderBy: { createdAt: 'desc' },
      include: { seller: { select: { fullName: true, studentCode: true } } },
    }),
    prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      take: 15,
      select: {
        id: true,
        orderCode: true,
        totalAmount: true,
        totalPoints: true,
        status: true,
        createdAt: true,
        buyer: { select: { fullName: true, studentCode: true } },
      },
    }),
  ]);

  const escrowHeldAmount = orders
    .filter((o) => o.status === 'PAID')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  const releasedAmount = orders
    .filter((o) => o.status === 'COMPLETED')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  const pendingWithdrawalsAmount = withdrawals
    .filter((w) => w.status === 'PENDING')
    .reduce((sum, w) => sum + w.amount, 0);

  const conversionRate = Number(
    ((summary.kpis.totalOrders / Math.max(summary.kpis.totalEvents, 1)) * 100).toFixed(1)
  );

  const serializedWithdrawals = withdrawals.map((w) => ({
    id: w.id,
    withdrawalCode: w.withdrawalCode,
    amount: w.amount,
    bankId: w.bankId,
    bankAccountNo: w.bankAccountNo,
    bankAccountName: w.bankAccountName,
    status: w.status,
    createdAt: w.createdAt.toISOString(),
    seller: w.seller,
  }));

  const serializedOrders = orders.map((o) => ({
    id: o.id,
    orderCode: o.orderCode,
    totalAmount: o.totalAmount,
    totalPoints: o.totalPoints,
    status: o.status,
    createdAt: o.createdAt.toISOString(),
    buyerName: o.buyer.fullName,
  }));

  return (
    <div className="flex flex-1 flex-col bg-canvas">
      <Navbar activeRoute="bi" />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-5 py-8 sm:px-8 lg:px-10"
      >
        <AdminBIPanels
          adminName={session.fullName}
          summary={summary}
          meetingPoints={meetingPoints}
          initialFinMetrics={{
            escrowHeldAmount,
            releasedAmount,
            pendingWithdrawalsAmount,
            conversionRate,
          }}
          initialWithdrawals={serializedWithdrawals}
          recentOrders={serializedOrders}
        />
      </main>
    </div>
  );
}
