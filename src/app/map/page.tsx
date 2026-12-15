import Link from 'next/link';
import { MapPin, Clock, ShieldCheck, ArrowRight } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import { MeetupMapBox } from '@/components/detail/MeetupMapBox';
import { CAMPUS_ZONE_LABELS } from '@/config/campus.config';
import { prisma } from '@/lib/prisma';
import type { CampusZone, MeetingPoint } from '@/types';

export const dynamic = 'force-dynamic';

export default async function CampusMapPage() {
  const [rawPoints, activeListings] = await Promise.all([
    prisma.meetingPoint.findMany({ orderBy: { id: 'asc' } }),
    prisma.listing.findMany({
      where: { status: 'ACTIVE' },
      select: { meetingPointIds: true },
    }),
  ]);

  const pointCounts: Record<string, number> = {};
  for (const p of rawPoints) {
    pointCounts[p.id] = activeListings.filter((l) => l.meetingPointIds.includes(p.id)).length;
  }

  const meetingPoints: MeetingPoint[] = rawPoints.map((p) => ({
    id: p.id,
    buildingName: p.buildingName,
    campusZone: p.campusZone as CampusZone,
    latitude: p.latitude,
    longitude: p.longitude,
    isActive: p.isActive,
  }));

  const totalActiveListings = activeListings.length;

  return (
    <div className="min-h-screen bg-canvas text-foreground">
      <Navbar activeRoute="map" />

      <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-brand-border pb-6">
          <div className="max-w-2xl space-y-2">
            <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              HCMUTE SAFE MEETUP NETWORK
            </p>
            <h1 className="font-display text-3xl font-normal tracking-tight text-foreground sm:text-5xl">
              Bản đồ 5 điểm giao nhận nội bộ
            </h1>
            <p className="text-sm leading-relaxed text-ink-secondary">
              Mọi giao dịch C2C đều thực hiện trực tiếp tại các điểm có camera an ninh, bảo vệ trực và sóng Wi-Fi trường để quét QR xác nhận{' '}
              <span className="font-mono text-xs font-semibold text-foreground" translate="no">
                HMAC-SHA256
              </span>
              .
            </p>
          </div>

          <div className="flex items-center gap-6 border border-foreground/15 bg-surface px-5 py-3">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-wider text-brand-muted">
                Điểm hẹn
              </div>
              <div className="font-display text-2xl font-semibold text-foreground tabular-nums">
                {meetingPoints.length}
              </div>
            </div>
            <div className="h-8 w-px bg-brand-border" aria-hidden="true" />
            <div>
              <div className="font-mono text-[11px] uppercase tracking-wider text-brand-muted">
                Tin đang mở
              </div>
              <div className="font-display text-2xl font-semibold text-brand tabular-nums">
                {totalActiveListings}
              </div>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <MeetupMapBox
              meetingPoints={meetingPoints}
              heightClass="h-[460px]"
              hidePointGrid
            />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-foreground/15 bg-mineral px-4 py-3 text-xs text-ink-secondary">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                Khung giờ hỗ trợ an toàn: <strong className="text-foreground">07:00 – 19:30</strong> hàng ngày
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                Không giao dịch ngoài khuôn viên trường
              </span>
            </div>
          </div>

          <div className="space-y-3 lg:col-span-5">
            <h2 className="font-display text-xl font-semibold text-foreground">
              Chọn khu vực để lọc tin đăng
            </h2>
            <ul className="space-y-3">
              {rawPoints.map((point, idx) => (
                <li
                  key={point.id}
                  className="border border-foreground/20 bg-surface p-4 transition-colors hover:border-brand"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-brand tabular-nums">
                          0{idx + 1}
                        </span>
                        <h3 className="text-sm font-semibold text-foreground">
                          {point.buildingName}
                        </h3>
                      </div>
                      <p className="text-xs text-ink-secondary">
                        Khu vực: {CAMPUS_ZONE_LABELS[point.campusZone as CampusZone]}
                      </p>
                      <p className="font-mono text-[11px] text-brand-muted tabular-nums">
                        {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}
                      </p>
                    </div>

                    <span className="border border-brand/25 bg-brand-soft px-2.5 py-1 font-mono text-xs font-semibold text-brand tabular-nums">
                      {pointCounts[point.id] ?? 0} tin
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-brand-border/60 pt-3">
                    <span className="text-[11px] text-ink-secondary">
                      Camera an ninh &amp; QR Check-in
                    </span>
                    <Link
                      href={`/?campusZone=${point.campusZone}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-brand transition-colors hover:text-foreground"
                    >
                      Xem tin tại điểm này
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </main>
    </div>
  );
}
