import type { Metadata } from 'next';
import { MapExplorer } from '@/components/catalog/MapExplorer';
import Navbar from '@/components/layout/Navbar';
import { prisma } from '@/lib/prisma';
import type { CampusZone, MeetingPoint } from '@/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Điểm hẹn giao nhận',
  description:
    'Chọn điểm hẹn trong khuôn viên ĐH Sư phạm Kỹ thuật TP.HCM (HCMUTE) hoặc tìm địa điểm bên ngoài trên Google Maps.',
};

export default async function CampusMapPage() {
  const rawPoints = await prisma.meetingPoint.findMany({
    orderBy: { id: 'asc' },
  });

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
          <h1 className="page-heading">Điểm hẹn giao nhận.</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-ink-secondary">
            Chọn nhanh khu vực trong khuôn viên HCMUTE hoặc nhập địa điểm gặp
            mặt bên ngoài để xem trực tiếp trên Google Maps.
          </p>
        </header>
        <MapExplorer points={meetingPoints} />
      </main>
    </>
  );
}
