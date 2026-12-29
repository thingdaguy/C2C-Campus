'use client';

import { useState } from 'react';
import { ExternalLink, MapPin } from 'lucide-react';
import type { CampusZone, MeetingPoint } from '@/types';

interface MeetupMapBoxProps {
  meetingPoints: MeetingPoint[];
  heightClass?: string;
  hidePointGrid?: boolean;
  selectedId?: string;
  onSelectPoint?: (id: string) => void;
  title?: string;
  subtitle?: string;
  customQuery?: string;
  customCoords?: { lat: number; lng: number } | null;
}

const ZONE_LABELS: Record<CampusZone, string> = {
  MAIN_CAMPUS: 'Khu trung tâm',
  DORM_A: 'KTX Khu A',
  DORM_B: 'KTX Khu B',
  LIBRARY: 'Thư viện',
  LAB_AREA: 'Khu thực hành',
};

const HCMUTE_CAMPUS_QUERY =
  'Trường Đại học Sư phạm Kỹ thuật TP.HCM, 1 Võ Văn Ngân, Thủ Đức, Hồ Chí Minh';

export function MeetupMapBox({
  meetingPoints,
  heightClass = 'h-56',
  hidePointGrid = false,
  selectedId: controlledSelectedId,
  onSelectPoint,
  title = 'Bản đồ điểm hẹn',
  subtitle = 'Hiển thị vị trí thực tế trên Google Maps.',
  customQuery,
  customCoords,
}: MeetupMapBoxProps) {
  const [internalSelectedId, setInternalSelectedId] = useState<string>(
    meetingPoints[0]?.id ?? '',
  );
  const selectedId = controlledSelectedId ?? internalSelectedId;

  const handleSelect = (id: string) => {
    setInternalSelectedId(id);
    onSelectPoint?.(id);
  };

  const activePoint =
    meetingPoints.find((p) => p.id === selectedId) ?? meetingPoints[0];

  let mapQuery = HCMUTE_CAMPUS_QUERY;
  let zoom = 16;

  if (customCoords) {
    mapQuery = `${customCoords.lat},${customCoords.lng}`;
    zoom = 17;
  } else if (customQuery && customQuery.trim().length > 0) {
    mapQuery = customQuery.trim();
    zoom = 16;
  } else if (activePoint) {
    mapQuery = `${activePoint.latitude},${activePoint.longitude}`;
    zoom = 17;
  }

  const encodedQuery = encodeURIComponent(mapQuery);
  const embedUrl = `https://maps.google.com/maps?q=${encodedQuery}&hl=vi&z=${zoom}&output=embed`;
  const externalUrl = `https://www.google.com/maps/search/?api=1&query=${encodedQuery}`;

  return (
    <section className="rounded-xl border border-brand-border bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
          <p className="text-xs text-ink-secondary">{subtitle}</p>
        </div>
        <a
          href={externalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
        >
          Mở Google Maps
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>

      <div
        className={`mt-4 ${heightClass} w-full overflow-hidden rounded-xl border border-brand-border bg-canvas`}
      >
        <iframe
          title={title}
          src={embedUrl}
          className="h-full w-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
      </div>

      {!hidePointGrid && meetingPoints.length > 0 && (
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {meetingPoints.map((point) => (
            <button
              key={point.id}
              type="button"
              onClick={() => handleSelect(point.id)}
              className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                selectedId === point.id
                  ? 'border-brand bg-brand-soft font-semibold text-foreground'
                  : 'border-foreground/15 bg-canvas text-ink-secondary hover:border-foreground/30'
              }`}
            >
              <MapPin
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand"
                aria-hidden="true"
              />
              <div>
                <div className="font-semibold text-foreground">
                  {point.buildingName}
                </div>
                <div>{ZONE_LABELS[point.campusZone]}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
