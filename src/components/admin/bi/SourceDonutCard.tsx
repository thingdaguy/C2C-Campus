'use client';

import type { EChartsOption } from 'echarts';
import { EChartBox } from '@/components/bi/EChartBox';
import type { AnalyticsData } from '@/modules/admin/analytics.service';
import { BI_LIGHT, BI_PALETTE, BI_TOOLTIP } from './biTheme';

export function SourceDonutCard({
  sources,
  ready,
}: {
  sources: AnalyticsData['sources'];
  ready: boolean;
}) {
  const sorted = [...sources].sort((a, b) => b.value - a.value);
  const total = sorted.reduce((n, s) => n + s.value, 0);

  const option: EChartsOption = {
    animation: false,
    tooltip: {
      ...BI_TOOLTIP,
      trigger: 'item',
      formatter: (p: unknown) => {
        const d = p as { name?: string; value?: number; percent?: number };
        return `<b>${d.name}</b><br/>${d.value ?? 0} sự kiện (${d.percent ?? 0}%)`;
      },
    },
    title: {
      text: total.toLocaleString('vi-VN'),
      subtext: 'Sự kiện',
      left: 'center',
      top: '36%',
      textStyle: { color: BI_LIGHT.ink, fontSize: 26, fontWeight: 400 },
      subtextStyle: { color: BI_LIGHT.muted, fontSize: 11 },
      itemGap: 4,
    },
    series: [
      {
        name: 'Sự kiện',
        type: 'pie',
        radius: ['62%', '84%'],
        center: ['50%', '50%'],
        padAngle: 3,
        itemStyle: { borderRadius: 6 },
        label: { show: false },
        data: sorted.map((s, idx) => ({
          name: s.name,
          value: s.value,
          itemStyle: { color: BI_PALETTE[idx % BI_PALETTE.length] },
        })),
      },
    ],
  };

  return (
    <section className="panel flex min-w-0 flex-col justify-between p-6">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-[15.5px] font-medium text-foreground">
          Nguồn truy cập UTM
        </h2>
        <span className="rounded-full border border-brand-border bg-[#fafbfc] px-2.5 py-1 text-[11px] text-ink-secondary">
          {sorted.length} nguồn
        </span>
      </div>

      {!sorted.length ? (
        <div className="flex h-64 items-center justify-center text-sm text-brand-muted">
          Chưa có dữ liệu trong phạm vi này.
        </div>
      ) : (
        <div className="my-auto grid items-center gap-5 pt-2 sm:grid-cols-[195px_1fr]">
          <div className="mx-auto w-[195px]">
            {ready ? (
              <EChartBox option={option} height={205} />
            ) : (
              <div className="h-[205px]" />
            )}
          </div>
          <ul className="space-y-3 text-xs">
            {sorted.map((s, idx) => {
              const pct = total ? Math.round((s.value / total) * 100) : 0;
              return (
                <li key={s.name} className="flex items-center gap-2.5">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor: BI_PALETTE[idx % BI_PALETTE.length],
                    }}
                  />
                  <span className="truncate font-mono text-[11.5px] text-ink-secondary">
                    {s.name}
                  </span>
                  <span className="flex-1 border-b border-dashed border-[#e1e4ec]" />
                  <span className="font-medium tabular-nums text-foreground">
                    {pct}%
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
