import type { Metadata } from 'next';
import Link from 'next/link';
import Navbar from '@/components/layout/Navbar';
import { AdminBIPanels } from '@/components/bi/AdminBIPanels';
import { listingService } from '@/modules/listings/listing.service';
import { telemetryService } from '@/modules/telemetry/telemetry.service';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin BI Dashboard & Giám sát An toàn',
  description: 'Bảng điều khiển phân tích nhu cầu môn học, mạng lưới trao đổi liên khoa và giám sát an toàn hệ thống Campus C2C.',
};

export default async function AdminBIDashboardPage() {
  const [summary, meetingPoints] = await Promise.all([
    telemetryService.getDashboardSummary(),
    listingService.getMeetingPoints(),
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <Navbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-9 sm:px-8 lg:px-10 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
              Phân tích vận hành và an toàn hệ thống
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Theo dõi nhu cầu theo tuần học kỳ, luồng trao đổi liên khoa, điểm hẹn và nhật ký bảo mật.
            </p>
          </div>
          <Link
            href="/"
            className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-400"
          >
            Quay lại sàn giao dịch
          </Link>
        </div>

        <AdminBIPanels summary={summary} meetingPoints={meetingPoints} />
      </main>
    </div>
  );
}
