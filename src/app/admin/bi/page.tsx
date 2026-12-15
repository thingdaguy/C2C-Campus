import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import { AdminBIPanels } from '@/components/bi/AdminBIPanels';
import { getSessionUser } from '@/lib/auth/session';
import { listingService } from '@/modules/listings/listing.service';
import { telemetryService } from '@/modules/telemetry/telemetry.service';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin BI Dashboard & Giám sát An toàn',
  description: 'Bảng điều khiển phân tích nhu cầu môn học, mạng lưới trao đổi liên khoa và giám sát an toàn hệ thống Campus C2C.',
};

export default async function AdminBIDashboardPage() {
  const session = await getSessionUser();
  if (!session || session.role !== 'ADMIN') {
    redirect('/login');
  }

  const [summary, meetingPoints] = await Promise.all([
    telemetryService.getDashboardSummary(),
    listingService.getMeetingPoints(),
  ]);

  return (
    <div className="flex flex-1 flex-col bg-canvas">
      <Navbar activeRoute="bi" />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-5 py-8 sm:px-8 lg:px-10"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-brand-border/70 pb-5">
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-foreground [text-wrap:balance]">
              Phân tích vận hành và an toàn hệ thống
            </h1>
            <p className="mt-1.5 text-sm text-ink-secondary">
              Theo dõi nhu cầu theo tuần học kỳ, luồng trao đổi liên khoa, điểm hẹn và nhật ký bảo mật.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex items-center rounded-full border border-brand-border/80 bg-surface px-4 py-2 text-xs font-semibold text-ink-secondary transition-colors duration-150 hover:border-brand hover:text-foreground"
          >
            Quay lại sàn giao dịch
          </Link>
        </div>

        <AdminBIPanels summary={summary} meetingPoints={meetingPoints} />
      </main>
    </div>
  );
}
