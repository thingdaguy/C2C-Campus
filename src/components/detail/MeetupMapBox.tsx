'use client';

import { useEffect, useRef, useState } from 'react';
import type { CampusZone, MeetingPoint } from '@/types';

interface MeetupMapBoxProps {
  meetingPoints: MeetingPoint[];
  heightClass?: string;
  hidePointGrid?: boolean;
  selectedId?: string;
  onSelectPoint?: (id: string) => void;
}

const ZONE_LABELS: Record<CampusZone, string> = {
  MAIN_CAMPUS: 'Khu trung tâm',
  DORM_A: 'KTX Khu A',
  DORM_B: 'KTX Khu B',
  LIBRARY: 'Thư viện',
  LAB_AREA: 'Khu thực hành',
};

export function MeetupMapBox({
  meetingPoints,
  heightClass = 'h-56',
  hidePointGrid = false,
  selectedId: controlledSelectedId,
  onSelectPoint,
}: MeetupMapBoxProps) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const [internalSelectedId, setInternalSelectedId] = useState<string>(meetingPoints[0]?.id ?? '');
  const selectedId = controlledSelectedId ?? internalSelectedId;
  const handleSelect = (id: string) => {
    setInternalSelectedId(id);
    onSelectPoint?.(id);
  };

  useEffect(() => {
    let mapInstance: import('leaflet').Map | null = null;
    let isMounted = true;

    async function initMap() {
      if (!mapRef.current || meetingPoints.length === 0) return;
      const L = await import('leaflet');
      if (!isMounted || !mapRef.current) return;

      const centerPoint = meetingPoints[0];
      mapInstance = L.map(mapRef.current).setView(
        [centerPoint.latitude, centerPoint.longitude],
        16,
      );

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(mapInstance);

      for (const point of meetingPoints) {
        const marker = L.circleMarker([point.latitude, point.longitude], {
          radius: 8,
          color: '#152530',
          fillColor: '#166088',
          fillOpacity: 0.9,
          weight: 2,
        }).addTo(mapInstance);
        marker.bindPopup(
          `<strong>${point.buildingName}</strong><br/>${ZONE_LABELS[point.campusZone]}`,
        );
        marker.on('click', () => handleSelect(point.id));
      }
    }

    void initMap();

    return () => {
      isMounted = false;
      if (mapInstance) mapInstance.remove();
    };
  }, [meetingPoints]);

  return (
    <section className="border border-foreground/20 bg-surface p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-semibold text-foreground">
            Bản đồ điểm hẹn giao nhận (HCMUTE)
          </h2>
          <p className="text-xs text-ink-secondary">
            Leaflet / OpenStreetMap — chọn điểm hẹn công khai để trao đổi an toàn
          </p>
        </div>
      </div>

      <link
        rel="stylesheet"
        href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
        crossOrigin=""
      />
      <div ref={mapRef} className={`mt-4 ${heightClass} w-full border border-foreground/15 bg-canvas`} />

      {!hidePointGrid && (
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {meetingPoints.map((point) => (
            <button
              key={point.id}
              type="button"
              onClick={() => handleSelect(point.id)}
              className={`border px-3 py-2 text-left text-xs transition-colors ${
                selectedId === point.id
                  ? 'border-brand bg-brand-soft font-semibold text-foreground'
                  : 'border-foreground/15 bg-canvas text-ink-secondary hover:border-foreground/30'
              }`}
            >
              <div className="font-semibold text-foreground">{point.buildingName}</div>
              <div>{ZONE_LABELS[point.campusZone]}</div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
