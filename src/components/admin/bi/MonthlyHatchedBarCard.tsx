'use client';

import type { EChartsOption } from 'echarts';
import { EChartBox } from '@/components/bi/EChartBox';
import type { AnalyticsData } from '@/modules/admin/analytics.service';
import { money } from '../shared';
import { BI_DARK, BI_TOOLTIP, createHatchPattern } from './biTheme';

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
    ? createHatchPattern('#1a1f2e', 'rgba(255, 255, 255, 0.085)')
    : '#1a1f2e';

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
      data: monthly.map((m) => m.month),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: BI_DARK.muted, fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      minInterval: 10,
      splitLine: { lineStyle: { color: '#1e2332', type: 'dashed' } },
      axisLabel: { color: BI_DARK.muted, fontSize: 11 },
    },
    series: [
      {
        type: 'bar',
        barMaxWidth: 34,
        data: monthly.map((m) => {
          const isPeak = m.month === peakMonth;
          return {
            value: m.orders,
            itemStyle: isPeak
              ? {
                  borderRadius: [10, 10, 5, 5],
                  color: {
                    type: 'linear',
                    x: 0,
                    y: 0,
                    x2: 0,
                    y2: 1,
                    colorStops: [
                      { offset: 0, color: '#8b5cf6' },
                      { offset: 1, color: '#4f46e5' },
                    ],
                  },
                  borderColor: 'rgba(255,255,255,0.28)',
                  borderWidth: 1,
                }
              : {
                  borderRadius: [10, 10, 5, 5],
                  color:
                    typeof hatch === 'string'
                      ? hatch
                      : { image: hatch, repeat: 'repeat' },
                  borderColor: '#2c3349',
                  borderWidth: 1,
                },
            label: isPeak
              ? {
                  show: true,
                  position: 'top',
                  distance: 8,
                  formatter: `${m.orders} đơn`,
                  backgroundColor: '#241e44',
                  borderColor: '#7c6af6',
                  borderWidth: 1,
                  borderRadius: 99,
                  padding: [3, 8],
                  color: '#e4dcff',
                  fontSize: 10.5,
                  fontWeight: 600,
                }
              : { show: false },
          };
        }),
      },
    ],
  };

  return (
    <section className="panel min-w-0 p-5 sm:p-6">
      <h2 className="text-[15px] font-semibold text-foreground">
        Giao dịch theo thời gian
      </h2>
      <p className="mb-4 mt-1 text-xs leading-5 text-brand-muted">
        Số đơn tạo theo tháng (gồm cả đơn đã hủy) · cột nổi là tháng cao điểm
      </p>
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
