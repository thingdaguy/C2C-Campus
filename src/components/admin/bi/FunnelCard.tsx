'use client';

import type { EChartsOption } from 'echarts';
import { EChartBox } from '@/components/bi/EChartBox';
import type { AnalyticsData } from '@/modules/admin/analytics.service';
import { BI_DARK, BI_PALETTE, BI_TOOLTIP } from './biTheme';

export function FunnelCard({
  funnel,
  ready,
}: {
  funnel: AnalyticsData['funnel'];
  ready: boolean;
}) {
  const hasData = funnel.some((f) => f.count > 0);
  const maxVal = Math.max(1, funnel[0]?.count ?? 1);

  const option: EChartsOption = {
    animation: false,
    grid: { left: 16, right: 86, top: 12, bottom: 20, containLabel: true },
    tooltip: {
      ...BI_TOOLTIP,
      trigger: 'axis',
      formatter: (params: unknown) => {
        const arr = params as Array<{ name: string; value: number }>;
        const item = arr[0];
        if (!item) return '';
        const pct = Math.round((item.value / maxVal) * 100);
        return `<b>${item.name}</b><br/>Số lượt: <b>${item.value}</b> (${pct}% so với xem trang)`;
      },
    },
    xAxis: {
      type: 'value',
      minInterval: 1,
      splitLine: { lineStyle: { color: '#1e2332', type: 'dashed' } },
      axisLabel: { color: BI_DARK.muted, fontSize: 11 },
    },
    yAxis: {
      type: 'category',
      inverse: true,
      data: funnel.map((f) => f.label),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: BI_DARK.secondary, fontSize: 12, fontWeight: 500 },
    },
    series: [
      {
        type: 'bar',
        barMaxWidth: 22,
        showBackground: true,
        backgroundStyle: { color: '#191e2c', borderRadius: 8 },
        label: {
          show: true,
          position: 'right',
          color: BI_DARK.ink,
          fontSize: 11.5,
          fontWeight: 600,
          formatter: (p: unknown) => {
            const v = (p as { value?: number }).value ?? 0;
            return `${v} (${Math.round((v / maxVal) * 100)}%)`;
          },
        },
        data: funnel.map((f, idx) => ({
          value: f.count,
          itemStyle: {
            color: BI_PALETTE[idx % BI_PALETTE.length],
            borderRadius: [0, 8, 8, 0],
          },
        })),
      },
    ],
  };

  return (
    <section className="panel min-w-0 p-5 sm:p-6 xl:col-span-2">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-semibold text-foreground">
            Phễu chuyển đổi hành vi
          </h2>
          <p className="mt-1 text-xs text-brand-muted">
            Tỷ lệ chuyển đổi từ xem trang, xem sản phẩm đến hoàn tất giao dịch
          </p>
        </div>
        {hasData && (
          <span className="rounded-full border border-success-border bg-success-soft px-3 py-1 text-[11.5px] font-semibold tabular-nums text-success">
            Chuyển đổi cuối: {Math.round(((funnel.at(-1)?.count ?? 0) / maxVal) * 100)}%
          </span>
        )}
      </div>

      {!hasData ? (
        <div className="flex h-64 items-center justify-center text-sm text-brand-muted">
          Chưa có dữ liệu trong phạm vi này.
        </div>
      ) : ready ? (
        <EChartBox option={option} height={280} />
      ) : (
        <div className="h-72" />
      )}
    </section>
  );
}
