import type { CampusZone, MeetingPoint } from '@/types';

interface MeetupMapBoxProps {
  meetingPoints: MeetingPoint[];
}

const ZONE_LABELS: Record<CampusZone, string> = {
  MAIN_CAMPUS: 'Khu trung tâm',
  DORM_A: 'KTX Khu A',
  DORM_B: 'KTX Khu B',
  LIBRARY: 'Thư viện',
  LAB_AREA: 'Khu thực hành',
};

function projectPoints(points: MeetingPoint[]) {
  const width = 440;
  const height = 210;
  const padX = 52;
  const padY = 38;

  const lats = points.map((p) => p.latitude);
  const lngs = points.map((p) => p.longitude);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);

  const latSpan = maxLat - minLat;
  const lngSpan = maxLng - minLng;

  return points.map((point, index) => {
    const nx =
      lngSpan > 0.00001
        ? (point.longitude - minLng) / lngSpan
        : (index + 1) / (points.length + 1);
    const ny =
      latSpan > 0.00001
        ? 1 - (point.latitude - minLat) / latSpan
        : 0.45 + (index % 2 === 0 ? -0.14 : 0.14);

    return {
      ...point,
      x: Math.round(padX + nx * (width - padX * 2)),
      y: Math.round(padY + ny * (height - padY * 2)),
    };
  });
}

export function MeetupMapBox({ meetingPoints }: MeetupMapBoxProps) {
  const projected = projectPoints(meetingPoints);

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-[15px] font-semibold text-foreground">
            Điểm hẹn giao nhận trong trường
          </h3>
          <p className="text-xs text-slate-500">
            Chọn điểm hẹn công khai để trao đổi an toàn
          </p>
        </div>
        <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand">
          {meetingPoints.length} điểm hẹn
        </span>
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-brand-border/60 bg-surface-subtle">
        <svg viewBox="0 0 440 210" className="h-48 w-full" role="img" aria-label="Sơ đồ điểm hẹn">
          <rect width="440" height="210" fill="#F4F7F9" />
          <path d="M0 70 H440 M0 140 H440 M145 0 V210 M295 0 V210" stroke="#DBE9EE" strokeWidth="1.5" />
          <path d="M40 105 Q220 82 400 112" stroke="#C0D6DF" strokeWidth="5" fill="none" strokeLinecap="round" />

          {projected.map((pt, idx) => (
            <g key={pt.id}>
              <circle cx={pt.x} cy={pt.y} r="13" fill="#DBE9EE" />
              <circle cx={pt.x} cy={pt.y} r="9" fill="#166088" />
              <text
                x={pt.x}
                y={pt.y + 3.5}
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="10"
                fontWeight="700"
              >
                {idx + 1}
              </text>
            </g>
          ))}
        </svg>
      </div>

      <ul className="mt-4 divide-y divide-slate-100">
        {projected.map((pt, idx) => (
          <li key={pt.id} className="flex items-center justify-between gap-3 py-2.5 text-[13px]">
            <div className="flex items-center gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand text-[11px] font-bold text-white">
                {idx + 1}
              </span>
              <div>
                <span className="font-medium text-foreground">{pt.buildingName}</span>
                <span className="ml-2 text-xs text-slate-500">({ZONE_LABELS[pt.campusZone]})</span>
              </div>
            </div>
            <span className="text-xs text-slate-400 tabular-nums">
              {pt.latitude.toFixed(4)}, {pt.longitude.toFixed(4)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
