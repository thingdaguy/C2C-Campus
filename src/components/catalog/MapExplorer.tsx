'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, MapPin } from 'lucide-react';
import { MeetupMapBox } from '@/components/detail/MeetupMapBox';
import { CAMPUS_ZONE_LABELS, HCMUTE_CAMPUS_ADDRESS } from '@/config/campus.config';
import type { MeetingPoint } from '@/types';

export function MapExplorer({ points }: { points: MeetingPoint[] }) {
  const [selectedPointId, setSelectedPointId] = useState(points[0]?.id ?? '');
  const selectedPoint = points.find((p) => p.id === selectedPointId) ?? points[0];

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[340px_1fr]">
      <div className="space-y-4 rounded-2xl border border-brand-border bg-surface p-5">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Các điểm hẹn gợi ý tại HCMUTE
          </h2>
          <p className="mt-1 text-xs text-ink-secondary">
            Chọn khu vực để xem trên Google Maps và lọc tin đăng giao nhận tại
            điểm đó. Người bán cũng có thể nhập vị trí tùy chọn khi đăng tin.
          </p>
        </div>

        <div className="space-y-2">
          {points.map((p) => {
            const active = selectedPointId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPointId(p.id)}
                aria-pressed={active}
                className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors ${
                  active
                    ? 'border-brand bg-brand-soft font-semibold text-foreground'
                    : 'border-brand-border bg-canvas text-ink-secondary hover:text-foreground'
                }`}
              >
                <span className="flex items-center gap-2">
                  <MapPin
                    className={`h-4 w-4 shrink-0 ${active ? 'text-brand' : 'text-brand-muted'}`}
                    aria-hidden="true"
                  />
                  <span>{p.buildingName}</span>
                </span>
                <span className="shrink-0 text-[11px] text-brand-muted">
                  {CAMPUS_ZONE_LABELS[p.campusZone]}
                </span>
              </button>
            );
          })}
        </div>

        {selectedPoint && (
          <Link
            href={`/?meetingPointId=${encodeURIComponent(selectedPoint.id)}`}
            className="flex w-full items-center justify-between rounded-xl bg-brand px-4 py-2.5 text-xs font-semibold text-surface transition-opacity hover:opacity-90"
          >
            <span>Xem tin đăng tại {selectedPoint.buildingName}</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
      </div>

      <div className="lg:sticky lg:top-24">
        <MeetupMapBox
          meetingPoints={points}
          selectedId={selectedPointId}
          onSelectPoint={setSelectedPointId}
          heightClass="h-[520px]"
          hidePointGrid
          title={selectedPoint?.buildingName ?? 'Khuôn viên HCMUTE'}
          subtitle={HCMUTE_CAMPUS_ADDRESS}
          customQuery={HCMUTE_CAMPUS_ADDRESS}
        />
      </div>
    </div>
  );
}
