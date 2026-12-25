'use client';

import type { EChartsOption } from 'echarts';
import { EChartBox } from '@/components/bi/EChartBox';
import type { AnalyticsData } from '@/modules/admin/analytics.service';
import { BI_DARK, BI_PALETTE, BI_TOOLTIP } from './biTheme';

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
      subtext: 'Tổng sự kiện',
      left: 'center',
      top: '38%',
      textStyle: { color: BI_DARK.ink, fontSize: 24, fontWeight: 700 },
      subtextStyle: { color: BI_DARK.muted, fontSize: 11 },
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
    <section className="panel flex min-w-0 flex-col justify-between p-5 sm:p-6">
      <div>
        <h2 className="text-[15px] font-semibold text-foreground">
          Nguồn truy cập UTM
        </h2>
        <p className="mt-1 text-xs leading-5 text-brand-muted">
          Tỷ trọng sự kiện theo nguồn chiến dịch đầu học kỳ
        </p>
      </div>

      {!sorted.length ? (
        <div className="flex h-64 items-center justify-center text-sm text-brand-muted">
          Chưa có dữ liệu trong phạm vi này.
        </div>
      ) : (
        <div className="my-auto grid items-center gap-5 pt-4 sm:grid-cols-[200px_1fr]">
          <div className="mx-auto w-[200px]">
            {ready ? <EChartBox option={option} height={210} /> : <div className="h-[210px]" />}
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
                  <span className="flex-1 border-b border-dashed border-[#272e42]" />
                  <span className="font-semibold tabular-nums text-foreground">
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
