'use client';

import { useEffect, useState } from 'react';
import { Activity, CheckCircle2, ShoppingBag, Wallet } from 'lucide-react';
import type { AnalyticsData } from '@/modules/admin/analytics.service';
import { money } from './shared';
import { FacultyExchangeCard } from './FacultyExchangeCard';
import { DemandHeatmapCard } from './bi/DemandHeatmapCard';
import { MonthlyHatchedBarCard } from './bi/MonthlyHatchedBarCard';
import { MeetingPointCard } from './bi/MeetingPointCard';
import { SourceDonutCard } from './bi/SourceDonutCard';
import { FunnelCard } from './bi/FunnelCard';

export function AnalyticsPanels({ data }: { data: AnalyticsData }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const completionPct = data.kpis.orders
    ? Math.round((data.kpis.completed / data.kpis.orders) * 100)
    : 0;

  const cards = [
    {
      label: 'Giá trị giao dịch',
      value: money(data.kpis.amount),
      pill: 'Doanh số hợp lệ',
      pillTone: 'border-[#333c57] bg-[#1a1f30] text-brand',
      icon: Wallet,
    },
    {
      label: 'Đơn hàng trong phạm vi',
      value: data.kpis.orders.toLocaleString('vi-VN'),
      pill: `${data.facultyNodes.length} khoa`,
      pillTone: 'border-[#2b344d] bg-[#171d2c] text-ink-secondary',
      icon: ShoppingBag,
    },
    {
      label: 'Giao dịch hoàn tất',
      value: data.kpis.completed.toLocaleString('vi-VN'),
      pill: `${completionPct}% thành công`,
      pillTone: 'border-success-border bg-success-soft text-success',
      icon: CheckCircle2,
    },
    {
      label: 'Sự kiện hành vi',
      value: data.kpis.events.toLocaleString('vi-VN'),
      pill: `${data.sources.length} nguồn UTM`,
      pillTone: 'border-warning-border bg-warning-soft text-warning',
      icon: Activity,
    },
  ];

  return (
    <>
      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        {cards.map((c) => (
          <section key={c.label} className="panel p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-ink-secondary">
                <c.icon size={14} className="text-brand-muted" />
                {c.label}
              </span>
            </div>
            <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-[26px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-foreground">
                {c.value}
              </p>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${c.pillTone}`}
              >
                {c.pill}
              </span>
            </div>
          </section>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <DemandHeatmapCard demand={data.demand} ready={ready} />
        <MonthlyHatchedBarCard monthly={data.monthly} ready={ready} />
        <MeetingPointCard points={data.points} ready={ready} />
        <SourceDonutCard sources={data.sources} ready={ready} />
        <FacultyExchangeCard network={data.network} ready={ready} />
        <FunnelCard funnel={data.funnel} ready={ready} />
      </div>

      <section className="panel mt-6 overflow-x-auto">
        <table className="data-table">
          <caption className="border-b border-brand-border p-5 text-left text-[15px] font-semibold text-foreground">
            Chi tiết hiệu suất điểm hẹn
          </caption>
          <thead>
            <tr>
              <th>Điểm hẹn</th>
              <th>Tổng đơn</th>
              <th>Hoàn tất</th>
              <th>Tỷ lệ thành công</th>
            </tr>
          </thead>
          <tbody>
            {data.points.map((p) => (
              <tr key={p.id}>
                <td className="font-medium text-foreground">{p.name}</td>
                <td className="tabular-nums text-ink-secondary">{p.total}</td>
                <td className="tabular-nums text-ink-secondary">{p.completed}</td>
                <td>
                  <div className="flex items-center gap-3">
                    <div className="h-2 w-28 overflow-hidden rounded-full bg-[#1b2131]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#0ea5e9] to-[#34d399]"
                        style={{ width: `${p.rate}%` }}
                      />
                    </div>
                    <span className="font-semibold tabular-nums text-foreground">
                      {p.rate}%
                    </span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
