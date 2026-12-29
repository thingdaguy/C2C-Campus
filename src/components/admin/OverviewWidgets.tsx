import Link from 'next/link';
import { ArrowUpRight, Sparkles } from 'lucide-react';

export function SegmentedArcGauge({
  rate,
  completed,
  total,
}: {
  rate: number;
  completed: number;
  total: number;
}) {
  const ticks = 18;
  const activeTicks = Math.round((Math.min(100, Math.max(0, rate)) / 100) * ticks);

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox="0 0 240 132"
        className="w-full max-w-[250px]"
        aria-label={`Tỷ lệ hoàn tất ${rate}%`}
      >
        {Array.from({ length: ticks }).map((_, i) => {
          const angleDeg = -180 + (i / (ticks - 1)) * 180;
          const rad = (angleDeg * Math.PI) / 180;
          const cx = 120;
          const cy = 118;
          const rInner = 74;
          const rOuter = 104;
          const x1 = cx + rInner * Math.cos(rad);
          const y1 = cy + rInner * Math.sin(rad);
          const x2 = cx + rOuter * Math.cos(rad);
          const y2 = cy + rOuter * Math.sin(rad);
          const active = i < activeTicks;
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={active ? (i > ticks * 0.5 ? '#5b46f6' : '#7c69ff') : '#eaedf3'}
              strokeWidth="9.5"
              strokeLinecap="round"
            />
          );
        })}
        <text
          x="120"
          y="96"
          textAnchor="middle"
          fill="#111318"
          fontSize="36"
          fontWeight="600"
          style={{
            fontFamily: 'var(--font-admin-sans), sans-serif',
            fontVariantNumeric: 'tabular-nums',
            letterSpacing: '-0.025em',
          }}
        >
          {rate}%
        </text>
        <text
          x="120"
          y="117"
          textAnchor="middle"
          fill="#767c8e"
          fontSize="11.5"
        >
          {completed}/{total} đơn hoàn tất
        </text>
      </svg>
    </div>
  );
}

export function ActivityCalendarCard({
  monthKey,
  dayCounts,
  topCourse,
}: {
  monthKey: string;
  dayCounts: Record<number, number>;
  topCourse: { courseCode: string; courseName: string; events: number } | null;
}) {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr) || 2026;
  const month = Number(mStr) || 3;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstDow = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const maxDay = Math.max(1, ...Object.values(dayCounts));

  const cells: Array<{ day: number | null; count: number }> = [
    ...Array.from({ length: firstDow }, () => ({ day: null, count: 0 })),
    ...Array.from({ length: daysInMonth }, (_, i) => ({
      day: i + 1,
      count: dayCounts[i + 1] ?? 0,
    })),
  ];

  return (
    <section className="panel flex flex-col justify-between p-6">
      <div>
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-[15.5px] font-medium text-foreground">
            Tháng {mStr}/{year}
          </h2>
          <span className="rounded-full border border-brand-border bg-[#fafbfc] px-2.5 py-1 font-mono text-[11px] text-ink-secondary">
            {Object.values(dayCounts).reduce((a, b) => a + b, 0)} đơn
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] text-brand-muted">
          {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => (
            <span key={d} className="pb-1 font-medium">
              {d}
            </span>
          ))}
          {cells.map((c, idx) => {
            if (!c.day) {
              return <div key={idx} className="hatch-surface h-8 rounded-lg" />;
            }
            const intensity = c.count / maxDay;
            const isPeak = intensity >= 0.7 && c.count > 0;
            const cls =
              c.count === 0
                ? 'hatch-surface text-[#8f95a6]'
                : isPeak
                  ? 'bg-[#5b46f6] font-medium text-white shadow-[0_4px_12px_rgba(91,70,246,0.28)]'
                  : intensity >= 0.35
                    ? 'border border-[#d8d3fe] bg-[#f1efff] font-medium text-[#4634c9]'
                    : 'border border-[#eaedf3] bg-[#fafbfc] text-ink-secondary';
            return (
              <div
                key={idx}
                title={`Ngày ${c.day}/${mStr}: ${c.count} đơn`}
                className={`relative flex h-8 items-center justify-center rounded-lg text-[11.5px] tabular-nums ${cls}`}
              >
                {c.day}
                {isPeak && (
                  <span className="absolute bottom-1 size-1 rounded-full bg-white" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {topCourse && (
        <Link
          href={`/admin/bi?courseCode=${topCourse.courseCode}`}
          className="panel-well mt-4 flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:border-[#cfd4e2]"
        >
          <div className="min-w-0">
            <p className="text-[11px] text-brand-muted">Học phần nổi bật</p>
            <p className="mt-0.5 truncate text-[13px] font-medium text-foreground">
              {topCourse.courseName}
            </p>
          </div>
          <span className="metric-num shrink-0 text-xl text-foreground">
            {topCourse.events}
            <span className="ml-1 text-[11px] font-sans text-success">lượt</span>
          </span>
        </Link>
      )}
    </section>
  );
}

export function InsightSpotlightCard({
  crossFacultyPct,
  topCourse,
}: {
  crossFacultyPct: number;
  topCourse: { courseCode: string; courseName: string; events: number } | null;
}) {
  const filledBlocks = Math.max(1, Math.round((crossFacultyPct / 100) * 10));

  return (
    <section className="relative flex flex-col justify-between overflow-hidden rounded-[18px] bg-gradient-to-br from-[#624cf5] via-[#533de2] to-[#3f2cb8] p-6 text-white shadow-[0_14px_30px_rgba(83,61,226,0.22)]">
      <div className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-white/12 blur-2xl" />
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/16 px-3 py-1 text-[11.5px] font-medium backdrop-blur-sm">
          <Sparkles size={13} />
          Điểm sáng Campus
        </span>
        <p className="mt-5 text-[19px] font-normal leading-[1.45] tracking-[-0.015em] text-white/95">
          <span className="metric-num inline-block rounded-lg border border-white/40 bg-white/15 px-2 py-0.5 text-[18px]">
            {crossFacultyPct}%
          </span>{' '}
          đơn hàng trao đổi chéo giữa các khoa, dẫn đầu bởi môn{' '}
          <span className="font-medium">
            {topCourse?.courseName ?? 'Thương mại điện tử'}
          </span>
          .
        </p>
      </div>

      <div className="mt-6">
        <div className="grid grid-cols-10 gap-1.5">
          {Array.from({ length: 10 }).map((_, i) => (
            <span
              key={i}
              className={`h-6 rounded-md ${
                i < filledBlocks ? 'bg-white shadow-xs' : 'bg-white/22'
              }`}
            />
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between text-xs text-white/85">
          <span>Liên kết 8 khoa HCMUTE</span>
          <Link
            href="/admin/bi"
            className="inline-flex items-center gap-1 font-medium text-white hover:underline"
          >
            Xem Sankey
            <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>
    </section>
  );
}

export function PayoutMeterBar({
  paidCount,
  totalCount,
}: {
  paidCount: number;
  totalCount: number;
}) {
  const ticks = 32;
  const ratio = totalCount ? paidCount / totalCount : 0;
  const active = Math.round(ratio * ticks);
  const pct = Math.round(ratio * 100);

  return (
    <div className="panel-well p-3.5">
      <div className="mb-2.5 flex items-center justify-between text-xs">
        <span className="text-ink-secondary">Tiến độ giải ngân</span>
        <span className="font-medium tabular-nums text-foreground">
          {paidCount}/{totalCount} ({pct}%)
        </span>
      </div>
      <div className="flex items-center gap-1">
        {Array.from({ length: ticks }).map((_, i) => (
          <span
            key={i}
            className={`h-4 flex-1 rounded-xs ${
              i < active
                ? i > ticks * 0.55
                  ? 'bg-[#f59e0b]'
                  : 'bg-[#16a34a]'
                : 'bg-[#e3e6ee]'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
