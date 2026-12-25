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
  const ticks = 22;
  const activeTicks = Math.round((Math.min(100, Math.max(0, rate)) / 100) * ticks);

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox="0 0 220 124"
        className="w-full max-w-[240px]"
        aria-label={`Tỷ lệ hoàn tất ${rate}%`}
      >
        {Array.from({ length: ticks }).map((_, i) => {
          const angleDeg = -180 + (i / (ticks - 1)) * 180;
          const rad = (angleDeg * Math.PI) / 180;
          const cx = 110;
          const cy = 112;
          const rInner = 70;
          const rOuter = 94;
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
              stroke={active ? (i > ticks * 0.55 ? '#8b5cf6' : '#6d5df6') : '#242a3b'}
              strokeWidth="6.5"
              strokeLinecap="round"
            />
          );
        })}
        <text
          x="110"
          y="92"
          textAnchor="middle"
          fill="#f3f6fc"
          fontSize="30"
          fontWeight="700"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {rate}%
        </text>
        <text
          x="110"
          y="112"
          textAnchor="middle"
          fill="#7f8aa1"
          fontSize="11"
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
    <section className="panel flex flex-col justify-between p-5 sm:p-6">
      <div>
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold text-foreground">
              Nhịp độ tháng {mStr}/{year}
            </h2>
            <p className="mt-1 text-xs text-brand-muted">
              Mật độ đơn tạo theo từng ngày
            </p>
          </div>
          <span className="rounded-full border border-brand-border bg-[#181d2b] px-2.5 py-1 font-mono text-[11px] text-ink-secondary">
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
              return <div key={idx} className="hatch-surface h-8 rounded-lg opacity-45" />;
            }
            const intensity = c.count / maxDay;
            const cls =
              c.count === 0
                ? 'hatch-surface text-[#657087]'
                : intensity >= 0.7
                  ? 'bg-gradient-to-br from-[#6d5df6] to-[#8b5cf6] font-semibold text-white shadow-[0_0_12px_rgba(109,93,246,0.45)]'
                  : intensity >= 0.35
                    ? 'border border-[#4c4299] bg-[#241f48] font-medium text-[#d8cffd]'
                    : 'border border-[#2b3248] bg-[#191e2c] text-ink-secondary';
            return (
              <div
                key={idx}
                title={`Ngày ${c.day}/${mStr}: ${c.count} đơn`}
                className={`flex h-8 items-center justify-center rounded-lg text-[11.5px] tabular-nums ${cls}`}
              >
                {c.day}
              </div>
            );
          })}
        </div>
      </div>

      {topCourse && (
        <Link
          href={`/admin/bi?courseCode=${topCourse.courseCode}`}
          className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-brand-border bg-[#0e1118] px-3.5 py-3 transition-colors hover:border-[#343c54]"
        >
          <div className="min-w-0">
            <p className="text-[11px] text-brand-muted">Học phần sôi động nhất</p>
            <p className="mt-0.5 truncate text-xs font-semibold text-foreground">
              {topCourse.courseName} ({topCourse.courseCode})
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-success-border bg-success-soft px-2.5 py-1 text-[11px] font-semibold tabular-nums text-success">
            {topCourse.events} lượt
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
    <section className="relative flex flex-col justify-between overflow-hidden rounded-[18px] border border-[#8b7cff]/40 bg-gradient-to-br from-[#6b46f6] via-[#5c3ee0] to-[#4327b8] p-6 text-white shadow-[0_14px_34px_rgba(92,62,224,0.34)]">
      <div className="pointer-events-none absolute -right-8 -top-8 size-36 rounded-full bg-white/10 blur-2xl" />
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11.5px] font-medium backdrop-blur-sm">
          <Sparkles size={13} />
          Điểm sáng Campus
        </span>
        <p className="mt-5 text-[18px] font-medium leading-7 tracking-[-0.015em] text-white/95">
          <span className="inline-block rounded-lg border border-white/35 bg-white/15 px-2 py-0.5 font-semibold tabular-nums">
            {crossFacultyPct}%
          </span>{' '}
          đơn hàng trao đổi chéo giữa các khoa, dẫn đầu bởi môn{' '}
          <span className="font-semibold">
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
                i < filledBlocks ? 'bg-white shadow-xs' : 'bg-white/20'
              }`}
            />
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between text-xs text-white/80">
          <span>Liên kết 8 khoa HCMUTE</span>
          <Link
            href="/admin/bi"
            className="inline-flex items-center gap-1 font-semibold text-white hover:underline"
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
    <div className="rounded-xl border border-brand-border bg-[#0d1017] p-3.5">
      <div className="mb-2.5 flex items-center justify-between text-xs">
        <span className="text-ink-secondary">Tiến độ giải ngân</span>
        <span className="font-semibold tabular-nums text-foreground">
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
                  ? 'bg-warning'
                  : 'bg-success'
                : 'bg-[#222838]'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
