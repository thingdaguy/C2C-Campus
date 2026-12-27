import type { Metadata } from 'next';
import { MapExplorer } from '@/components/catalog/MapExplorer';
import Navbar from '@/components/layout/Navbar';
import { prisma } from '@/lib/prisma';
import type { CampusZone, MeetingPoint } from '@/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Bản đồ điểm hẹn trong trường',
  description:
    'Xem 5 điểm hẹn giao nhận an toàn trong khuôn viên HCMUTE và KTX, lọc tin đăng theo từng điểm hẹn.',
};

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
    pointCounts[p.id] = activeListings.filter((l) =>
      l.meetingPointIds.includes(p.id),
    ).length;
  }

  const meetingPoints: MeetingPoint[] = rawPoints.map((p) => ({
    id: p.id,
    buildingName: p.buildingName,
    campusZone: p.campusZone as CampusZone,
    latitude: p.latitude,
    longitude: p.longitude,
    isActive: p.isActive,
  }));

  return (
    <>
      <Navbar activeRoute="map" />
      <main
        id="main-content"
        className="mx-auto w-full max-w-7xl flex-1 px-5 py-9 sm:px-8"
      >
        <header className="mb-8">
          <h1 className="page-heading">Hẹn gặp ngay trong trường.</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-ink-secondary">
            Chọn địa điểm thuận tiện, xem tin đăng gần bạn và thống nhất thời
            gian trước khi gặp.
          </p>
        </header>
        <MapExplorer points={meetingPoints} counts={pointCounts} />
      </main>
    </>
  );
}
