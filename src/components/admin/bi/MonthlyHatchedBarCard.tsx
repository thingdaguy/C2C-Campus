'use client';

import type { EChartsOption } from 'echarts';
import { EChartBox } from '@/components/bi/EChartBox';
import type { AnalyticsData } from '@/modules/admin/analytics.service';
import { money } from '../shared';
import { BI_LIGHT, BI_TOOLTIP, createHatchPattern } from './biTheme';

export function MonthlyHatchedBarCard({
  monthly,
  ready,
}: {
  monthly: AnalyticsData['monthly'];
  ready: boolean;
}) {
  const maxOrders = Math.max(1, ...monthly.map((m) => m.orders));
  const peakMonth =
    monthly.find((m) => m.orders === maxOrders)?.month ?? monthly.at(-1)?.month;
  const hatch = ready
    ? createHatchPattern('#f2f4f8', 'rgba(17, 19, 24, 0.075)')
    : '#f2f4f8';

  const option: EChartsOption = {
    animation: false,
    grid: { left: 10, right: 14, top: 34, bottom: 24, containLabel: true },
    tooltip: {
      ...BI_TOOLTIP,
      trigger: 'axis',
      formatter: (params: unknown) => {
        const arr = params as Array<{ dataIndex: number }>;
        const item = monthly[arr[0]?.dataIndex ?? 0];
        if (!item) return '';
        return `<b>Tháng ${item.month}</b><br/>Số đơn: <b>${item.orders}</b><br/>Giá trị: <b>${money(item.amount)}</b>`;
      },
    },
    xAxis: {
      type: 'category',
      data: monthly.map((m) => `T${Number(m.month.slice(5))}`),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: BI_LIGHT.muted, fontSize: 11.5 },
    },
    yAxis: {
      type: 'value',
      minInterval: 10,
      splitLine: { lineStyle: { color: BI_LIGHT.gridLine, type: 'dashed' } },
      axisLabel: { color: BI_LIGHT.muted, fontSize: 11 },
    },
    series: [
      {
        type: 'bar',
        barMaxWidth: 36,
        data: monthly.map((m) => {
          const isPeak = m.month === peakMonth;
          return {
            value: m.orders,
            itemStyle: isPeak
              ? {
                  borderRadius: [12, 12, 6, 6],
                  color: {
                    type: 'linear',
                    x: 0,
                    y: 0,
                    x2: 0,
                    y2: 1,
                    colorStops: [
                      { offset: 0, color: '#6d5df6' },
                      { offset: 1, color: '#4f46e5' },
                    ],
                  },
                }
              : {
                  borderRadius: [12, 12, 6, 6],
                  color:
                    typeof hatch === 'string'
                      ? hatch
                      : { image: hatch, repeat: 'repeat' },
                  borderColor: '#e2e5ef',
                  borderWidth: 1,
                },
            label: isPeak
              ? {
                  show: true,
                  position: 'top',
                  distance: 8,
                  formatter: `${m.orders} đơn`,
                  backgroundColor: '#111318',
                  borderRadius: 99,
                  padding: [4, 10],
                  color: '#ffffff',
                  fontSize: 11,
                  fontWeight: 500,
                }
              : { show: false },
          };
        }),
      },
    ],
  };

  return (
    <section className="panel min-w-0 p-6">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-[15.5px] font-medium text-foreground">
          Giao dịch theo thời gian
        </h2>
        <span className="rounded-full border border-brand-border bg-[#fafbfc] px-2.5 py-1 text-[11px] text-ink-secondary">
          6 tháng gần nhất
        </span>
      </div>
      {!monthly.length ? (
        <div className="flex h-64 items-center justify-center text-sm text-brand-muted">
          Chưa có dữ liệu trong phạm vi này.
        </div>
      ) : ready ? (
        <EChartBox option={option} height={290} />
      ) : (
        <div className="h-72" />
      )}
    </section>
  );
}
